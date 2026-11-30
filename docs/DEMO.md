# SentinelVision — Demo Script and Screen Capture Plan

Phase 60 | Part 10 | Follow 00-GLOBAL-RULES.md and 01-CONVENTIONS.md

---

## Overview

**Audience:** Security operations team, system evaluation committee, or technical stakeholder.
**Duration:** ~40 min end-to-end (allow 60 min with Q&A).
**Format:** Live walkthrough on the staging instance; failures are shown honestly, not hidden.

---

## Prerequisites

| Item | Status | Notes |
|---|---|---|
| Staging stack running | Required | `scripts/release.sh` on staging host |
| At least one camera registered and consented | Required | CCTV or approved mobile device |
| At least one reference photo enrolled | Required | case must be `active` |
| Calibrated fusion artifact active | Required | `GET /api/v1/models` → `active` |
| `reviewer` and `investigator` accounts | Required | four-eyes and close demo |
| `docs/rehearsal-log.jsonl` from last rehearsal run | Required | timings used in narration |

> [!NOTE]
> Any step requiring live footage or trained model weights is **BLOCKED** without those resources.
> Record the BLOCKED reason; never substitute fake data.

> [!TIP]
> Run `npx ts-node tsconfig.scripts.json scripts/rehearsal/run.ts` on staging the day before the
> demo to populate `docs/rehearsal-log.jsonl` with real timings.

---

## Screen-capture plan

| Screen | Route / action | Capture moment | Callout |
|---|---|---|---|
| Command Center overview | `/` (dashboard) | On load with active cases visible | Show priority queue and sighting count |
| Add camera on map | `/cameras` → drag pin | After pin is placed | FOV cone renders in real time |
| Phone live stream | `/mobile/stream` (mobile viewport) | While streaming | Show latency chip and "Using relay (TURN)" if applicable |
| Case with enrolled references | `/cases/[id]/references` | After enrollment completes | Show `enrolled` badge on each reference card |
| New sighting alert | Bell icon + action queue | Within 5 s of walking past camera | Show timestamp and confidence band |
| Review and confirm | Review sheet | After first reviewer confirms | Show "Awaiting second approval" state |
| Journey view | `/cases/[id]/journey` | After both approvals | Show multi-segment Viterbi path on map |
| Case report | Modal or `/reports/[id]` | After `POST /reports/case/:id` | Show PDF preview and SHA-256 hash |
| Audit chain verify | `/admin/audit` | After clicking "Verify chain" | Show `integrity: ok` |

> [!IMPORTANT]
> Capture at 1920 × 1080 minimum. Each capture must show the browser address bar so the route is
> visible. Annotate BLOCKED scenes in the recording with a text overlay.

---

## Best-path demo (happy path)

### Scene 0 — Health check (2 min)

```bash
curl -s $BASE_URL/health/ready | jq .
# → { "status": "ok", "details": { … } }

curl -s $BASE_URL/api/v1/models | jq '.data[] | {name, version, status}'
# → at least one record with "status": "active"
```

**Narration:** "All five services are ready. A calibrated fusion model is active, so automatic
verification will run on high-confidence candidates."

---

### Scene 1 — Camera registration and consent (5 min)

1. **Admin → Cameras → Map** — click **Add camera**.
2. Fill name, RTSP URL (or mobile stream URL), drag pin to real location, set FOV heading/angle.
3. Open camera detail → **Consent** tab → **Grant consent**, purpose `investigation`, 90 days.
   - Consent badge turns green; `cam_{id}_ai` path is provisioned in MediaMTX.
4. **Topology** tab → draw an edge to a second camera to record a walkable corridor.

📷 *Capture:* map with placed marker and FOV cone; consent badge.

---

### Scene 2 — Case creation and reference enrollment (5 min)

1. **Cases → New case** — fill description, incident time, location pin → **Create**.
2. Case is `draft`; navigate to **References** tab → upload 1–5 photos.
   - Validation: file type (magic bytes), dimensions (≥ 160 px), size (≤ 8 MB).
   - Each photo: EXIF stripped, max 2048 px JPEG, SHA-256 hash stored.
   - **Instant check** (`POST /cases/:id/references/check`) — nothing stored; "No match found".
   - Card shows `enrolling` spinner → `enrolled` after background job.
3. Click **Activate case** (requires ≥ 1 enrolled reference).

📷 *Capture:* reference card with `enrolled` badge; case header with `active` state.

---

### Scene 3 — Live detection (5 min)

> **BLOCKED** — requires live RTSP camera stream and enrolled reference photos.
> Record this scene only when physical hardware is available.

1. Walk subject past the consented camera.
2. The sampler captures frames at 2–8 fps; motion gate passes; Kafka pointer published.
3. ML pipeline: detect → gate → embed → match → fuse → corroborate → emit candidate.
4. **Alert bell increments** within 5 s (p95 budget from `docs/PERFORMANCE.md`).

📷 *Capture:* alert bell with count badge; action queue entry.

---

### Scene 4 — Human review and four-eyes approval (5 min)

1. Click candidate in action queue → **Review** sheet.
   - Shows: crop, reference thumbnail, fusion score with band, trail similarity, pose weight,
     score explanation, runner-up margin.
2. **Reviewer 1**: click **Confirm match** — status changes to "Awaiting second approval".
3. **Reviewer 2**: approve — `SightingConfirmed` event emitted; journey segment created.

📷 *Capture:* review sheet showing score explanation; "Awaiting second approval" state.

---

### Scene 5 — Journey reconstruction (3 min)

1. **Cases → [Case] → Journey** — Viterbi best path, timestamps, dwell times, merged segments.
2. Confidence band visible on each hop. Impossible edges (clock plausibility fail) are absent.
3. **Replay** control steps through sightings chronologically.

📷 *Capture:* journey map with multi-segment path.

---

### Scene 6 — Verification auto-tier (3 min)

1. **Admin → Settings → Verification** — show threshold sliders and readiness gate.
2. If gate is green: show an auto-verified sighting (green `V` badge vs human `✓`).
3. **Admin → Models → Monitoring** — PSI drift chart and 7-day precision trend.

📷 *Capture:* readiness gate status row; sighting list with auto-verify badge.

---

### Scene 7 — Shadow model status (3 min)

1. **Admin → Models → Shadow** — show agreement rate, false-positive delta, days running.
2. Walk through promotion gates checklist (do NOT promote unless a new artifact is ready).

📷 *Capture:* shadow tab with gate checklist.

---

### Scene 8 — Compliance and audit (3 min)

1. **Admin → Audit** — hash-chained ledger; click **Verify chain** → `integrity: ok`.
2. **Admin → Compliance** — retention policy, legal hold toggle, data-request queue.

📷 *Capture:* audit verify result; compliance page.

---

### Scene 9 — Case closure (2 min)

1. **Investigator** account → **Cases → [Case] → Close case** (step-up required).
2. Case → `closed`; Pinecone vectors deleted; retention clock starts.
3. Audit entry: `CaseClosed` with actor and timestamp.

📷 *Capture:* case status badge `closed`; audit entry.

---

### Scene 10 — Evaluation results (5 min)

Navigate to `docs/RESULTS.md` → present metric tables. All numeric cells are **BLOCKED** (datasets
not downloaded, model weights not pinned). Present the statistical framework and re-run commands
so the evaluator can reproduce results when data is available.

📷 *Capture:* `docs/RESULTS.md` open in a text editor or rendered HTML.

---

## Failure-case demo (one honest failure)

### Failure: Reference photo too low quality

1. Upload a photo with face smaller than 160 px.
2. Expected: HTTP 422 `REFERENCE_TOO_SMALL` with `details.minDimension: 160`.
3. Show the toast: "Photo rejected — face too small for reliable embedding".
4. Upload a compliant photo — it enrolls successfully.

**Narration:** "The quality gate rejects borderline evidence. This prevents low-quality vectors
from polluting the embedding space and producing false positives."

---

## Rehearsal checklist

Run `scripts/rehearsal/run.ts` on staging the day before. Expected log:

| Step ID | Description | Expected ≤ ms | BLOCKED? |
|---|---|---|---|
| S00_health_check | Services ready, active model | 500 | — |
| S01_camera_consent | Register camera + consent | 1 500 | — |
| S02_case_references | Create case + upload references | — | ✓ (live photo) |
| S03_live_detection | Walk subject, alert fires | 5 000 | ✓ (live camera) |
| S04_review_confirm | Four-eyes confirmation | — | ✓ (live sighting) |
| S05_journey | Journey has ≥ 1 segment | — | ✓ (depends S03/4) |
| S06_auto_verify | Readiness gate status | 500 | — |
| S07_shadow_status | Shadow reports listed | 500 | — |
| S08_audit_verify | Chain integrity ok | 1 000 | — |
| S09_case_close | Case closed, vectors deleted | — | ✓ (step-up) |
| S10_paper_tables | Paper tables exported | 2 000 | — |

Actual timings are written to `docs/rehearsal-log.jsonl`. Every BLOCKED item must be narrated
honestly during the demo.

---

## BLOCKED items summary

| Item | Reason | Unblock |
|---|---|---|
| Live camera RTSP stream | No physical CCTV / mobile device | Connect a camera; approve device in Admin |
| Reference photos (Scenes 2–5) | Real JPEG files required | Provide consented photos |
| Brevo email alerts | `BREVO_API_KEY` not set | Add secret to `.env.staging` |
| Google / GitHub OAuth | Credentials not set | Add `GOOGLE_*` / `GITHUB_*` to `.env.staging` |
| Evaluation metric tables | Datasets not downloaded; weights not pinned | Complete Phase 10 |
| Staging cloud deploy | No server or domain configured | Provision server; run `scripts/release.sh` |
| TURN relay mobile test | No coturn server reachable from mobile data | Deploy coturn; set `TURN_*` vars |

---

## Rollback during demo

```powershell
# API / worker crash
pnpm --filter backend dev

# ML service crash
node scripts/run-ml.mjs uvicorn

# Health check
curl http://localhost:4000/health/ready

# Model rollback (step-up required)
# POST /api/v1/admin/models/:name/:version/rollback
# Or: Admin → Models → [model] → Rollback
```

Full disaster recovery: `docs/RECOVERY.md` and `scripts/rollback.sh`.
