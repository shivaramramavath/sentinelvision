# Security and Privacy

Status: target; update as built.

## Authentication
- Access JWT (15 min) in browser memory only (Zustand `auth.store`, never `localStorage`/`sessionStorage`); refresh token in an httpOnly, Secure, SameSite=Lax cookie (`sv_rt`, `Path=/api/v1/auth`) stored as a rotating Redis session with single-flight silent refresh in Axios; a non-secret `sv_session=1` presence flag cookie (`Path=/`) lets Next.js middleware perform fast redirects; reuse revokes all sessions. argon2id hashing. OAuth (Google, GitHub) links only verified emails and never raises roles.
- Step-up (password or emailed OTP, 5 min) for: role change, user disable, password change, RTSP reveal, consent revoke, thresholds, model activation and promotion, case close, manual clock offset, training permission.
- Mobile operators use a separate realm (`aud: mobile`), one session, stream-only; publish tokens are single-path and 5 minutes.

## Roles
| Role | Can |
|---|---|
| super_admin | everything, including verification and learning settings |
| investigator | cases (including close), search, review, evidence, reports, cameras, per-case auto-verify |
| reviewer | review and spot-check sightings, view evidence |
| viewer | read-only |
| mobile_operator | stream only |
Permissions are enforced on the server (deny by default). Four-eyes applies to critical cases; on critical cases an auto-verified sighting never counts as a confirmation.

## Privacy rules
1. Output is "Possible match" only.
2. Non-matching people's biometrics are never persisted (memory only, at most 2 minutes). Per-case hard negatives and trail vectors exist only for matched or rejected candidates and are deleted with the case.
3. A camera is processed only with valid consent, purpose and signage.
4. Emails and alerts contain case number, camera, time and band only.
5. EXIF and GPS stripped; SHA-256 before upload; images only via 300 s signed URLs; every view audited.
6. Search images are processed in memory and never stored.
7. Retention per data class (sightings, images, trail vectors, hard negatives, training data) with legal hold; data-subject workflow.
8. Stored times are UTC only.

## Automated verification safeguards
- ML supplies evidence; the verification module decides; any doubt goes to a human; no auto-accept after a timeout.
- Readiness gate: calibrated artifact with measured precision lower bound, no drift alert, model not stale, consent valid, camera past warm-up. Otherwise paused with a stated reason.
- Kill switches (global, per case, per camera); automatic pause when humans overturn too many auto-accepts; spot checks of a sample; every decision stores method, reason codes, scores, thresholds, model and policy version.
- Only human-confirmed sightings promote references (prevents reference poisoning).

## Learning safeguards
Training uses gold labels (human confirmed, human rejected, spot check) from cases with `allowTraining`; never passers-by data; training never competes with live inference; new models pass gates, shadow mode and approval; rollback available.

## ML security
Models load only from hash-verified artifacts; activation is audited; the ML service fetches images only from allowlisted hosts; service-to-service token on non-health routes; no biometrics or image bytes in logs.

## Hardening checklist
- [x] helmet, CORS allowlist, Redis-backed throttling, CSP with nonce
- [x] DTO validation on every route; IDOR tests for every id route
- [x] Secrets only in env; secret scanning and dependency audit in CI

## Research Data Handling (Phase 10)
- Raw footage, CVAT annotations, and the participant consent register (`P001` -> real name) live strictly on encrypted external/volume storage outside Git (`data/` and `*.mp4` are `.gitignore`d).
- Templates live in `docs/consent/`; signed copies are never committed.
- Participant withdrawal deletes all corresponding raw footage, annotations, and manifest entries within 7 days.
- [x] No tokens in browser storage; server-only modules never in the client bundle
- [x] Staging proxy isolates internal ports (MediaMTX API `9997`, Kafka `9092`, Redis `6379` not published); TURN uses time-limited HMAC-SHA1 credentials
- [ ] Import-boundary check green; outbox and relay monitored
- [ ] Legal basis, consent and the training policy reviewed by the institution's data-protection officer

## Known limits
Face accuracy varies across groups; thresholds are design-time until calibrated per site; a small test set gives a wide precision interval, so auto-verification may stay paused. The compliance pack is a working template, not legal advice.

## Phase 40 Privacy Verification
- Non-matching tracks' crops and embeddings remain strictly in `TrackStateStore` process memory and are evicted by the 2-minute (`120,000 ms`) sweeper without touching Pinecone, MongoDB, disk, or logs (verified in `ml-service/tests/integration/test_privacy_cleanup.py`).
- Emitted candidate crops and 3 context frames are stored in Redis `cand:{eventId}:*` with a 30-minute (`1800 s`) TTL.
