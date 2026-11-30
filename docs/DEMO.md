# SentinelVision — Demo Script and Rehearsal Runbook

Part 10 | Phase 60 | Follow 00-GLOBAL-RULES.md and 01-CONVENTIONS.md

---

## Audience

Security operations team, system evaluation committee, or technical stakeholder.
Duration: ~40 minutes end-to-end (allow 60 minutes with Q&A).

---

## Prerequisites

| Item | Status | Notes |
|---|---|---|
| Local Docker Compose stack running | Required | `docker compose up -d` from project root |
| `pnpm dev` (web + API + worker) | Required | `pnpm dev` |
| `pnpm run:ml` (ML service) | Required | `node scripts/run-ml.mjs uvicorn` |
| Sampler + pipeline workers | Required | `node scripts/run-ml.mjs sampler` / `pipeline` |
| Atlas cluster reachable | Required | check `GET /health/ready` |
| At least one camera registered and consented | Required | CCTV or mobile device approved |
| At least one reference photo enrolled | Required | case must be `active` |
| Calibrated fusion artifact active | Required | `GET /api/v1/models` → `active` status |
| Reviewer (second account with `reviewer` role) | Required for four-eyes demo | |
| Investigator (account with `investigator` role) | Required for case close demo | |

> [!NOTE]
> Any step requiring live footage, a live camera, or trained model weights is **BLOCKED** without
> those resources. Mark it as such during the rehearsal; do not substitute fake data.

---

## Demo flow

### Scene 0 — Health check (2 min)

```bash
# Confirm all services ready
curl -s http://localhost:4000/health/ready | jq .
# Expected: { "status": "ok", "details": { ... } }

curl -s http://localhost:4000/api/v1/models | jq '.data[] | {name, version, status}'
# Expected: at least one entry with "status": "active"
```

Open `http://localhost:3000`. Sign in as admin. Navigate to **Admin → System** (shows build SHA and
service status). Confirm the status dot is green.

---

### Scene 1 — Camera registration and consent (5 min)

1. Navigate to **Cameras → Map**.
2. Click **Add camera** → fill RTSP URL, name, FOV heading, FOV angle.
3. Click the placed marker to open the detail modal.
4. Click **Consent** tab → **Grant consent** → confirm purpose `investigation`, valid for 90 days.
   - Consent badge turns green; AI processing is now enabled.
5. Show **Topology** tab → drag an edge between two cameras to record a walkable path.

> [!IMPORTANT]
> The map pin is dragged to a real GPS coordinate. Clock sync is performed automatically every 5 min;
> `ClockCard` shows last sync time and flags stale (> 15 min) in amber.

---

### Scene 2 — Case creation and reference enrollment (5 min)

1. Navigate to **Cases → New case**.
2. Fill: description, incident time, map pin.
3. Click **Create** (case is now `draft`).
4. Open the case → **References** tab → upload 1–5 photos of the subject.
   - Upload validates file type (magic bytes), dimensions (≥ 160 px), size (≤ 8 MB).
   - Each photo is sanitised (EXIF stripped, max 2048 px JPEG, SHA-256 hash).
   - **Instant check** (`POST /cases/:id/references/check`) runs against the watchlist; nothing is
     stored if no match found.
   - On acceptance, enrollment is queued; the reference card shows `enrolling` → `enrolled`.
5. Click **Activate case** (requires at least one enrolled reference).
   - Case moves to `active`; tracking begins; the watchlist badge appears.

---

### Scene 3 — Live detection and candidate (5 min, requires live camera)

> [!WARNING]
> This scene requires a live RTSP stream or an approved mobile device publishing.
> **BLOCKED** without live footage.

1. Open a second browser tab at **Cameras → [Camera name] → Live**.
   - The WHEP player connects; latency chip shows.
2. Walk the subject in front of the camera.
3. In the **Admin → Jobs** panel, observe `db-flush` and sampling metrics in Grafana.
4. Within ≤ 5 s (p95 budget), an **Alert** bell increments.
5. Navigate to **Command Center**.
   - The candidate appears in the **Action queue** with band `Possible match — High confidence`.
   - The sighting map marker appears on the camera location.

---

### Scene 4 — Human review and four-eyes approval (5 min)

1. Click the candidate in the action queue → **Review** sheet opens.
   - Shows: detected crop, reference thumbnail, fusion score with band, trail similarity score, pose
     weight used, score explanation (which features contributed), runner-up margin.
2. As `reviewer` account: click **Confirm match**.
   - Requires a second approval (four-eyes guard). System shows "Awaiting second approval".
3. Switch to second `reviewer` account → approve.
   - Sighting is confirmed; `SightingConfirmed` event emitted.
   - Case journey tab updates: new segment added.
   - If the sighting crop meets quality gates, it may promote to a reference (admin permission).

---

### Scene 5 — Journey reconstruction (3 min)

1. Navigate to **Cases → [Case] → Journey**.
2. Show the Viterbi-reconstructed best path across cameras with timestamps, dwell times, and
   merged segments.
3. Show the confidence band of each segment hop.
4. Click **Replay** on the timeline to step through sightings in chronological order.

---

### Scene 6 — Verification auto-tier (3 min, requires calibrated artifact)

1. Navigate to **Admin → Settings → Verification**.
   - Show thresholds: `autoAccept`, `autoAcceptPrecisionLower`, `spotCheckRate`.
   - Show readiness: all five gate conditions (calibrated model, no drift, consent, review quota,
     segment gap).
2. If the readiness gate is green, show an auto-verified sighting in the sighting list (green `V`
   badge vs human `✓` badge).
3. Navigate to **Admin → Models → Monitoring** → show PSI drift chart and last 7 days of precision.

---

### Scene 7 — Model shadow and promotion (3 min)

1. Navigate to **Admin → Models → Shadow**.
   - Show the shadow run table: agreement rate, false-positive delta, days running.
   - Show promotion gates: shadow days, regression, Phase 51d gates, step-up.
2. Walk through the promotion flow (do NOT actually promote in demo unless a new artifact is ready):
   ```
   POST /api/v1/admin/models/:name/:version/promote  (step-up required)
   POST /api/v1/admin/models/:name/:version/reject
   ```
3. Show the rollback button in the **Models** list (requires previous active version).

---

### Scene 8 — Compliance and audit (3 min)

1. Navigate to **Admin → Audit** → show the hash-chained ledger, search by event type.
2. Click **Verify chain** → confirm result: `integrity: "ok"`.
3. Navigate to **Admin → Compliance** → show retention policy, legal hold toggle on a closed case,
   data-request queue.
4. Show `docs/RECOVERY.md`: RPO 4 h, RTO 8 h, backup age on `GET /health/ready`.

---

### Scene 9 — Case closure (2 min, investigator role)

1. As `investigator`: open **Cases → [Case] → Overview → Close case** (step-up required).
2. Confirm: case moves to `closed`; trail vectors and hard negatives are deleted from Pinecone;
   retention clock starts (default 90 days).
3. Show audit entry: `CaseClosed` with actor and timestamp.

---

### Scene 10 — Evaluation results summary (5 min)

Navigate to `docs/RESULTS.md` (generated by this phase). Present:
- Face eval: LFW verification accuracy, IJB-C TAR at FAR — **BLOCKED** (datasets not downloaded).
- Re-ID eval: Rank-1 / mAP on Market-1501 / MSMT17 / Campus — **BLOCKED**.
- System eval: Configurations A–D precision/recall/F1, ECE, auto-verify tier — **BLOCKED**.
- Ablation: component contribution table — **BLOCKED**.

Present the statistical framework: 5 seeds, 1000-resample bootstrap, McNemar + Holm-Bonferroni.
Explain that all numeric cells will be filled when the dataset licence is obtained and GPU training
completes (Phase 10 prerequisite gate).

---

## Rehearsal checklist

Before the live demo, run through each scene with the full stack locally.
Record timing and any BLOCKED items in the table below.

| Scene | Description | Expected duration | Rehearsal result | BLOCKED? |
|---|---|---|---|---|
| 0 | Health check | 2 min | | |
| 1 | Camera + consent | 5 min | | |
| 2 | Case + references | 5 min | | |
| 3 | Live detection | 5 min | BLOCKED (no live camera) | ✓ |
| 4 | Human review + four-eyes | 5 min | | |
| 5 | Journey reconstruction | 3 min | | |
| 6 | Auto-verify tier | 3 min | | |
| 7 | Shadow + promotion | 3 min | | |
| 8 | Compliance + audit | 3 min | | |
| 9 | Case closure | 2 min | | |
| 10 | Eval results | 5 min | BLOCKED (datasets) | ✓ |
| **Total** | | **41 min** | | |

---

## Known BLOCKED items for the live demo

| Item | Reason | Unblock |
|---|---|---|
| Live camera RTSP stream (Scene 3) | No physical CCTV or mobile device connected | Connect a camera; approve device in admin |
| Brevo email alerts | `BREVO_API_KEY` not set | Set secret in `.env` |
| Google / GitHub OAuth login | OAuth credentials not set | Set `GOOGLE_CLIENT_ID/SECRET`, `GITHUB_CLIENT_ID/SECRET` |
| Evaluation metric tables (Scene 10) | LFW, IJB-C, Market-1501, MSMT17, campus datasets not downloaded; model weights not pinned | Complete Phase 10 data collection and licensing |
| Staging cloud deploy | No staging server or domain configured | Provision server, run `scripts/release.sh` |
| TURN relay test | No coturn server reachable from mobile data | Deploy coturn, set `TURN_*` vars |

---

## Rollback during demo

If the API or ML service crashes mid-demo:

```powershell
# Restart API and worker
pnpm --filter backend dev

# Restart ML
node scripts/run-ml.mjs uvicorn

# Check health
curl http://localhost:4000/health/ready
```

If a model activation causes inference errors:
```bash
# Roll back via UI: Admin → Models → [model] → Rollback
# Or via API (step-up required):
POST /api/v1/admin/models/:name/:version/rollback
```

Full disaster recovery: see `docs/RECOVERY.md` and `scripts/rollback.sh`.
