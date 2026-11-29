# Data Flow

Status: target flows. Mark each `built` when verified.

## A. Camera onboarding
1. Admin creates a camera; the RTSP URL is encrypted; `CameraCreated` provisions three MediaMTX paths.
2. A mobile operator registers and an admin approves the device (creates the linked camera); phones get single-path publish tokens and stream over WHIP.
3. Heartbeat sets `hb:{id}`; expiry marks the camera offline (immediate Mongo write), emits `camera.status` and `camera.events`.
4. Clock offsets (median of 5) and location snapshots are cached. A camera enters AI discovery only with valid consent.

## B. Opening a case
1. Step 1: details saved as a **draft**.
2. Step 2: each photo passes the instant check (`/enroll/check`, in memory, nothing stored): Good, Limited (body only) or Not usable.
3. Step 3: Open case needs at least one accepted photo. Photos are sanitised, hashed, stored; ML enrolls face and body vectors in Pinecone `active`; the case becomes `active` and the watchlist is updated.

## C. Live pipeline
```mermaid
sequenceDiagram
  participant S as Sampler
  participant R as Redis
  participant K as Kafka
  participant M as ML pipeline
  participant P as Pinecone
  participant W as Worker
  participant A as Verification
  S->>R: JPEG (10 min TTL, built Phase 35)
  S->>K: frames.raw pointer (built Phase 35)
  K->>M: consume (idempotent, built Phase 36)
  M->>M: detect, track, gate, embed (memory only, built Phase 36)
  M->>P: query active namespace (built Phase 37)
  M->>M: normalise, temporal, plausibility, fuse, calibrate, evidence (temporal & plausibility built Phase 38; hardneg, corroboration & emission built Phase 40)
  M->>K: matches.candidate (with evidence, built Phase 40)
  K->>W: consume (idempotent)
  W->>A: persist candidate, merge into sighting
  A->>A: decide: auto-accept, needs human, discard
```
Rules: non-match data lives at most 2 minutes in memory; a candidate needs 2 independent frames or one high-quality face; body-only uses stricter bands; no emission without an active calibrated fusion artifact.

## D. Sighting and verification
1. The candidate merges into a **sighting** (same camera and case within the dwell window). Stored: corrected UTC time, camera location snapshot, best face, body and context images with hashes, trail vectors.
2. The verification module runs the readiness gate then the policy. **Auto-accept** (face and Re-ID agree, strong, plausible, no conflict) gives `ml_verified` and an informational alert. **Any doubt** gives `unverified` and an action-required alert with reason codes. **Low score** is discarded.
3. A human confirms or rejects with a side-by-side compare view. Confirm may promote the crop to a reference (human-confirmed only). Reject removes the sighting from the route, deletes its trail vectors and stores a hard negative.
4. Late or out-of-order sightings, confirmations and rejections trigger re-evaluation of neighbours (contradictions demoted to needs-human).
5. A sample of auto-accepted sightings goes to spot checks; unanswered items trigger reminders then escalation and stay tentative.

## E. Route across cameras and days
Debounced job per case; k-best Viterbi over corrected UTC sightings with gap-aware plausibility; paths split into day segments when the gap exceeds the segment setting or the local date changes; verified sightings form the solid route, unverified ones are tentative. The map shows the route, a day selector, a timeline and the last verified location.

## F. Closing a case
Only an admin or investigator closes it (`cases:close`, step-up, reason). `CaseClosed` removes all vectors (active, trail, hardneg), stops processing and starts the retention clock; legal hold prevents purge.

## G. Background and write-behind
Counters, last-seen and heartbeat timestamps are buffered in Redis and flushed every minute. Jobs in the worker: offline sweeper, audit verify, reminders and escalation, reconcile, retention purge, model metrics, training scheduler.

## H. ML lifecycle
1. Data: consented multi-day recordings, annotations, frozen splits (phase 10), run tracking (11b).
2. Training offline: fusion and calibration weekly, Re-ID when enough gold labels exist; replay of original data; GPU lease so live inference is never starved.
3. Gates: frozen test not worse, recent holdout better, ECE within limit, per-camera checks.
4. Shadow mode: candidate runs next to the active model, nothing emitted; daily agreement report.
5. Promotion: admin approval with step-up (or optional auto-activation for calibration and fusion only); Re-ID promotion re-embeds all vectors into a new index and swaps (blue and green); rollback stays available.
6. Monitoring: per-version metrics, drift (PSI, KS), override rate of auto-verified sightings (auto-pause), reviewer precision.
