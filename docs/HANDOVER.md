# Handover Pack

Phase 60 | Full rehearsal, demo and delivery | Follow 00-GLOBAL-RULES.md and 01-CONVENTIONS.md

This document is for the person taking over operation, maintenance, or further development of
SentinelVision. Read it before touching any service in production.

---

## 1. What SentinelVision is

A multi-camera, evidence-gated, human-verified missing-person search system. The system:

- ingests CCTV (RTSP) and mobile (WebRTC WHIP) streams;
- detects and tracks people per camera;
- computes face + Re-ID embeddings and matches them against an enrolled case watchlist;
- fuses scores, applies temporal and plausibility filters, and emits candidates to human reviewers;
- auto-verifies high-confidence candidates when a calibrated model is active and the readiness gate
  passes; everything else goes to a human;
- records every decision in a hash-chained audit ledger;
- enforces camera-level consent, per-case training permission, retention purge and data-subject rights.

For the full architecture see `docs/ARCHITECTURE.md`. For all API routes see `docs/API.md`.

---

## 2. Credentials checklist

> [!CAUTION]
> Never commit secrets. Store them in the host secret store (or CI secrets) and inject via
> environment variables. Never put real values in `.env.example` or `.env.staging.example`.

| Credential | Variable(s) | Where to get it | Required for |
|---|---|---|---|
| MongoDB Atlas URI | `MONGODB_URI` | Atlas → Connect → Drivers | All backend functions |
| Pinecone API key | `PINECONE_API_KEY` | Pinecone console → API keys | Vector search and enrollment |
| Pinecone index names | `PINECONE_INDEX_FACE`, `PINECONE_INDEX_REID`, `ACTIVE_VECTOR_INDEX` | Your Atlas setup script | Face / Re-ID matching |
| Cloudinary | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary console | Reference photos, evidence, reports |
| Brevo API key | `BREVO_API_KEY` | Brevo → API & SMTP | Email verification, OTP, alerts |
| JWT secrets | `JWT_ACCESS_SECRET`, `SECRET_BOX_KEY` | Generate with `openssl rand -base64 32` | Auth tokens, RTSP URL encryption |
| OAuth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | Google Cloud Console, GitHub OAuth Apps | Google/GitHub sign-in |
| TURN server | `TURN_URLS`, `TURN_STATIC_SECRET`, `TURN_TTL_SEC` | Your coturn deployment | Mobile WebRTC behind NAT/firewall |
| ML service token | `ML_SERVICE_TOKEN` | Generate with `openssl rand -hex 32` | Backend → ML API auth |

**Rotation schedule:**
- `JWT_ACCESS_SECRET`: rotate every 90 days (invalidates all sessions — notify users).
- `SECRET_BOX_KEY`: rotate by re-encrypting all RTSP URLs; use `backend/scripts/` migration.
- `TURN_STATIC_SECRET`: rotate every 90 days (coturn HMAC credential rotation).

---

## 3. How to start the system

### Development (local)

```powershell
# 1. Infrastructure
pnpm infra:up          # starts Redis, Kafka, MediaMTX, MLflow, Prometheus, Grafana

# 2. Database
pnpm --filter backend migrate:up
pnpm --filter backend infra:pinecone   # creates Pinecone indexes if not present

# 3. Create the first admin user
pnpm --filter backend create-admin

# 4. Services (run in separate terminals)
pnpm dev               # Next.js (3000) + NestJS API (4000) + NestJS Worker
node scripts/run-ml.mjs uvicorn          # ML service (8000)
node scripts/run-ml.mjs sampler          # frame sampler worker
node scripts/run-ml.mjs pipeline         # pipeline consumer worker
```

### Staging

```bash
# On the staging host (after secrets are set in /etc/environment or systemd unit):
bash scripts/release.sh      # runs migrations, then brings up Docker Compose stack
bash scripts/smoke.sh        # checks /health/ready, /api/v1/models, /stream/ice-servers
```

Rollback if smoke fails:
```bash
bash scripts/rollback.sh     # brings up previous stack tag
```

---

## 4. How to add a camera

### CCTV (RTSP)

1. Sign in as `admin` or `operator`.
2. **Cameras → Map → Add camera**.
3. Fill: name, RTSP URL (the stream will be pulled by the sampler), GPS location, FOV heading,
   FOV angle.
4. Open the camera detail modal → **Consent** tab → **Grant consent** → choose purpose
   (`investigation` or `security`) and validity period (default 90 days).
5. The `cam_{id}_ai` stream path is now provisioned; the sampler picks it up within 30 s via
   the `GET /internal/cameras/active` poll.

### Mobile device (WebRTC WHIP)

1. **Cameras → Devices → Pending** — when a mobile device has registered via
   `POST /auth/mobile/register` and `POST /auth/mobile/login`, it appears here.
2. Click **Approve**. This creates a linked camera record and issues a publish token.
3. The mobile operator opens the mobile app → `/mobile/stream` → tap to start publishing.
4. Grant consent as above.

### Verify the camera is active

```bash
curl -H "Authorization: Bearer $TOKEN" $API_URL/cameras | jq '.data[] | {id, name, status}'
# → "status": "online" once the heartbeat arrives (within 45 s)
```

---

## 5. How to open a case

1. **Cases → New case** — fill description, incident time, incident location.
2. Upload 1–5 reference photos of the subject (**References** tab).
   - Each photo is validated (file type, dimensions ≥ 160 px, size ≤ 8 MB), sanitised (EXIF
     stripped, max 2048 px JPEG), and checked against the watchlist instantly. Nothing is stored
     until upload.
   - After upload, enrollment is queued. The card shows `enrolling` → `enrolled` (usually < 30 s
     with a running ML service and active Pinecone index).
3. Click **Activate case** (requires ≥ 1 enrolled reference).
   - Case moves to `active`; the subject's vectors are added to the watchlist; matching begins.
4. When the case is resolved:
   - **Investigator** (requires step-up) → **Close case**.
   - Pinecone vectors, hard negatives and trail vectors are deleted immediately.
   - Retention clock starts (default 90 days); sighting images and evidence are purged after that.

> [!IMPORTANT]
> A case is a draft until at least one reference photo is accepted by the instant check. No
> candidates are emitted until the case is `active`. Tracking continues while the case is `active`
> or `found`; a reviewer cannot close a case — only an `investigator` or `admin` can.

---

## 6. How to add a user

### Via the admin UI

**Admin → Users → Invite** (or **Create user** if direct creation is enabled):
- Fill email, name, and role.
- An invitation email is sent via Brevo (`BREVO_API_KEY` required).

### Via the CLI (for the first admin when no UI is running)

```bash
pnpm --filter backend create-admin
# prompts for email, password; creates a user with role "admin"
```

### Roles

| Role | Can do |
|---|---|
| `admin` | everything, including user management, model activation, settings |
| `investigator` | open/close cases, manage references, review sightings |
| `reviewer` | confirm/reject sightings (four-eyes approval required) |
| `operator` | add cameras, heartbeat, view cases |
| `viewer` | read-only access to cases and sightings |

> [!NOTE]
> Step-up authentication (password or emailed OTP) is required for sensitive actions:
> case close, model activate, threshold change, data-request update, RTSP URL reveal.

---

## 7. How to activate a new ML model

1. Train or receive the model artifact (must include a `manifest.json` with SHA-256 hash and
   `embedding_dim`).
2. Register it in MLflow: `python scripts/register_artifact.py --name face --version v2 --path …`
3. The artifact appears in **Admin → Models** with status `pending`.
4. Navigate to **Admin → Models → Shadow** — enable shadow mode (runs the candidate model
   alongside the active one for N days without emitting candidates).
5. After shadow gates pass (agreement rate, regression, ECE), click **Promote** (step-up required).
   - For `calibration` and `fusion` models, `autoActivateCalibration` can promote automatically.
   - For `reid`, admin approval is always required (vectors must be re-indexed — takes time).
6. Activation is audited (`ModelActivated` in the hash-chained ledger).
7. If the new model causes regressions: **Admin → Models → Rollback** (step-up) swaps back
   to `PREVIOUS_VECTOR_INDEX`.

---

## 8. Runbook summary

For the full runbook see `docs/RUNBOOK.md`. Key quick-reference:

| Situation | Action |
|---|---|
| Service is down | `docker compose ps`; check `GET /health/ready`; restart the failed service |
| ML pipeline is not producing candidates | Check `FUSION_NOT_READY` in ML logs; ensure a calibrated artifact is active |
| Auto-verification paused | **Admin → Settings → Verification → Readiness** — shows blocking reason |
| Kafka consumer lag > 500 | Grafana SLO alert fires; check sampler frame-drop metric; scale consumers |
| Audit chain verify fails | DO NOT delete entries; investigate tamper; freeze the case; contact legal |
| Model artifact SHA-256 mismatch at startup | ML service refuses to load; re-upload the correct artifact |
| Pinecone index corrupted | Run `backend/scripts/rebuild-vectors.ts` (resumable, blue/green swap) |
| Need to restore from backup | Follow `docs/RECOVERY.md`; RPO 4 h, RTO 8 h |
| Data-subject erasure request | **Admin → Compliance → Data requests → Action**; must be done within DPDP/GDPR deadline |

---

## 9. Known gaps before production

| Gap | Risk | Mitigated by |
|---|---|---|
| No live staging deploy verified | Smoke tests not run; rollback not drilled | Run `scripts/release.sh` on a staging server before go-live |
| Brevo not configured | Email verification, OTP, alerts all fail silently (DLQ) | Set `BREVO_API_KEY` |
| OAuth credentials not set | Google/GitHub sign-in unavailable | Set credentials or disable OAuth routes |
| TURN server not deployed | Mobile streams behind strict NAT/firewall fail | Deploy coturn; set `TURN_*` vars |
| No real model weights | ML pipeline produces no detections | Complete Phase 10 data collection and training |
| Evaluation metrics all BLOCKED | Cannot report accuracy to stakeholders | Complete Phase 10, download datasets, run eval suite |
| k6 load tests not run | API p95 < 300 ms budget unverified under load | Run `tests/load/*.js` with k6 on staging |
| Playwright e2e not run against live API | End-to-end browser flows unverified | Run `pnpm --filter frontend test:e2e` against a running stack |

---

## 10. Contact and escalation

- **Model concerns** → whoever ran the last training run (see MLflow experiment owner tag).
- **Privacy / compliance concerns** → data protection officer; use `docs/COMPLIANCE.md`.
- **Security incident** → follow `docs/THREAT_MODEL.md` incident response section; freeze audit log.
- **Infrastructure** → see `docs/RECOVERY.md` for backup contacts and restore procedures.

---

## Appendix: quick command reference

```powershell
# Health
curl http://localhost:4000/health/ready

# Migrations
pnpm --filter backend migrate:up
pnpm --filter backend migrate:status
pnpm --filter backend migrate:drift

# Export paper tables
pnpm export-tables      # → docs/paper-tables.json

# Rehearsal (requires staging)
# BASE_URL=https://staging.example.com ADMIN_EMAIL=... ADMIN_PASSWORD=... \
# npx ts-node tsconfig.scripts.json scripts/rehearsal/run.ts

# Audit verify
curl -H "Authorization: Bearer $TOKEN" http://localhost:4000/api/v1/admin/audit/verify

# Rebuild Pinecone vectors (resumable)
pnpm --filter backend tsc -p tsconfig.scripts.json
node backend/dist/scripts/scripts/rebuild-vectors.js

# Backup check (RPO)
pnpm --filter backend tsc -p tsconfig.scripts.json
node backend/dist/scripts/scripts/ops/backup-check.js
```
