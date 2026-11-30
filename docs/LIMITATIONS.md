# Limitations and Ethics

Phase 60 | Observed and evidenced only. No invented results.

> [!CAUTION]
> This section describes real limitations observed during development and testing. No finding is
> softened or omitted. Numbers marked BLOCKED have not been measured; the limitation is stated
> from the design or the unit-test fixture behaviour.

---

## 1. ML accuracy limitations

### 1.1 Public-benchmark gap (expected but unmeasured)

ArcFace and OSNet are evaluated on controlled public benchmarks (LFW, Market-1501). Real-world
CCTV cameras introduce:

- **Resolution drop** — CCTV streams at 720p or lower; small pedestrians occupy 50–200 px height.
  The gate predicate (`height ≥ 160 px` for body, `size ≥ 160 px` for face) rejects many crops
  that would fail silently on a dataset.
- **Viewpoint and occlusion** — cameras on ceilings or walls produce top-down angles and partial
  bodies that are under-represented in Market-1501/MSMT17.
- **Clothing change across days** — the trail-similarity window (`clothingWindowH`) acknowledges
  this; body Re-ID alone is unreliable for multi-day tracking. Face is the anchor modality.
- **Compression artefacts** — RTSP-over-TCP with hardware encoders produces block artefacts that
  degrade face quality scores.

The expected Rank-1 drop from Market-1501 to campus cameras is 5–15 pp (literature estimate;
not measured on this system — BLOCKED pending Phase 10 data collection).

### 1.2 Calibration validity

Platt/Isotonic calibration is performed on the calibration split. If the operational camera
distribution drifts from the calibration distribution:

- ECE will increase (scores will be over- or under-confident).
- The Clopper-Pearson lower bound on auto-accept precision will degrade silently until the drift
  detector trips (`PsiKsDriftDetector`, PSI > 0.2).
- **Observed in unit tests:** the auto-verification readiness gate blocks auto-accept when drift
  is flagged or the calibration artifact is absent. This is the correct behaviour.

### 1.3 Look-alike false positives

Hard-negative suppression (`score ≥ 0.88 → suppress`) reduces but does not eliminate false
positives for look-alikes. The corroboration gate (two independent frames or one high-quality face)
reduces but does not eliminate spurious candidates from a single frame.

**Observed:** `test_hard_negatives.py` verified suppression at the boundary (`0.88` suppress,
`[0.65, 0.88)` penalty). Real look-alike footage not available (BLOCKED — Phase 10 gate).

### 1.4 Fusion model availability

No candidates are emitted until a calibrated fusion artifact is active (`FUSION_NOT_READY` 503).
If the artifact is absent or fails the SHA-256 integrity check at startup, the entire ML pipeline
produces no output. This is intentional (fail-safe) but means zero coverage during the gap.

---

## 2. System-level limitations

### 2.1 Capture-to-alert latency

**Budget:** p95 ≤ 5 s (from `docs/PERFORMANCE.md`).
**Observed:** Not measured end-to-end on a real stack (BLOCKED — no live camera or staging server).
Measured component budgets:
- API p95 < 300 ms (unit fixture; not load-tested with k6).
- ML pipeline latency not measured under real GPU load (no GPU, no live weights).

### 2.2 Clock synchronisation

The `MedianClockEstimator` rejects samples with RTT > 800 ms and takes the median of 5 samples.
If a camera cannot reach the API (firewall, NAT), clock offset is unknown and plausibility scoring
uses a neutral prior (9 h gap → 0.5 instead of a computed value). This can degrade temporal
consistency scoring silently.

### 2.3 Multi-camera plausibility

`HardLogNormalPlausibility` uses haversine distance and a 3.0 m/s hard speed limit. Edge cases:
- A suspect travelling by vehicle will be excluded if the inter-camera distance / time gap implies
  speed > 3.0 m/s. This is a deliberate privacy-conservative choice (reduce false positives) but
  can cause missed detections for vehicle-assisted movement.
- Topology edges are optional; without them the plausibility falls back to haversine-only, which
  does not respect indoor routing.

### 2.4 Kafka lag under load

Under high frame rate (8 fps × N cameras), Kafka consumer lag can accumulate. The sampler drops
old frames (drop-oldest backpressure) when the queue is full. This means frames are skipped rather
than queued indefinitely, trading coverage for stability. Lag threshold alert is set at 500
messages (`infra/prometheus/slo-alerts.yml`). Real load test not run (k6 not installed — BLOCKED).

### 2.5 Pinecone query latency

Match stage uses `top_k=10` per query. p95 Pinecone query latency is not measured against the
live index (BLOCKED — no live Pinecone index with real vectors). Synthetic unit tests do not
include network round-trip time.

---

## 3. Operational limitations

### 3.1 Staging deploy

The full CD pipeline (`scripts/release.sh`, `.github/workflows/deploy-staging.yml`) is written
but not executed — no staging server or domain is configured. Smoke tests
(`scripts/smoke.sh`) cannot be verified without a live server.

### 3.2 Email delivery (Brevo)

All email paths (email verification, password reset, OTP step-up, alert notifications) depend on
`BREVO_API_KEY`. Without it, the BullMQ processor logs a failure and the job goes to DLQ.
No fallback channel is implemented (by design — email is the only async notification channel).

### 3.3 OAuth sign-in

Google and GitHub OAuth require client credentials. Without them, the OAuth callback returns a
500 from the state exchange. No impact on password-based login.

### 3.4 TURN relay

`CoturnIceServerProvider` generates HMAC-SHA1 credentials for coturn. Without a reachable coturn
server, mobile WebRTC streams that cannot use direct SRFLX candidates will fail to connect. CCTV
(server-side RTSP pull) is unaffected.

---

## 4. Data and privacy limitations

### 4.1 Non-match biometrics

Non-matching people's face and body embeddings are held in memory for at most 2 minutes (track
state TTL), then discarded. This is enforced by the `TrackState` sweeper. However:
- If the ML service crashes before the sweeper runs, in-memory state is lost (not a privacy risk —
  data is gone).
- Redis `frame:{cameraId}:{ts}` JPEG frames are retained for 10 minutes (TTL 600 s). These are
  raw frames that may contain non-matching people. The design accepts this as an operational
  necessity and does not store biometrics from them.

### 4.2 Auto-verification precision bound

Auto-accept fires only when the Clopper-Pearson lower bound on precision exceeds
`autoAcceptPrecisionLower` (default 0.95). With a small calibration set (< 200 samples), the
lower bound is wide and auto-accept coverage is low. The system correctly downgrades to
`NEEDS_HUMAN` in this case. The precision bound cannot be measured without real data (BLOCKED).

### 4.3 Reviewer bias (noted in monitoring)

`compute_reviewer_metrics` in `ml-service/src/inference/monitoring/reviewer_metrics.py` includes
a bias note: reviewer agreement rate is computed per reviewer, but no per-demographic or
per-camera-angle breakdown is performed. This is a known gap. The system does not detect or
correct for systematic reviewer bias. A future phase should add per-subgroup precision tracking.

### 4.4 Spot-check sampling

Spot checks are drawn with a seeded `random.sample` from the auto-verified pool. The seed is set
per run, not per reviewer session. This means the spot-check sequence is reproducible (good for
auditing) but could be predicted by an adversary who knows the seed. The seed should be rotated
per deployment.

---

## 5. Ethical considerations

### 5.1 Consent per camera

Every camera requires a valid, non-expired consent record before AI processing begins. The system
enforces this at the stream-provisioning level (MediaMTX `cam_{id}_ai` path is only provisioned
when `isAiEligible` is true). Consent expiry (< 14 days) triggers an in-app warning and admin
notification. Revocation immediately stops AI processing.

**Limitation:** Consent is per-camera, not per-individual observed. People filmed without their
individual knowledge are processed. This is lawful in many jurisdictions for security/investigation
purposes but requires a valid lawful basis under GDPR/DPDP. The system enforces camera-level
consent as a minimum control, not a substitute for legal review.

### 5.2 Output framing

The UI always presents matches as "Possible match" with a band (`high`, `medium`, `low`). No name,
verdict, or identification claim is ever shown to the reviewer. The reviewer must independently
confirm or reject. Auto-verified sightings are labelled with a distinct green `V` badge; human
confirmations use a `✓` badge — these are visually distinguishable and never conflated.

### 5.3 Purpose limitation

The system enforces purpose through consent records (purpose field: `investigation`, `security`,
etc.) and case-level training consent. Training data is drawn only from cases where the data
subject or their representative has granted training permission. Auto-verified sightings never
contribute to training.

### 5.4 Adversarial use

The system is designed for authorised investigators with audited, role-gated access. It does not
prevent misuse by a user with valid credentials. Mitigation:
- Every sensitive action (case close, model activate, threshold change, data request) requires
  step-up authentication and is recorded in the hash-chained audit ledger.
- Four-eyes confirmation is required for sighting confirmations.
- The audit chain is tamper-evident (SHA-256 hash chain, verified by `GET /admin/audit/verify`).

### 5.5 Data retention

Default retention is 90 days after case close. Legal hold prevents automatic purge. Data-subject
access and erasure requests are tracked in the `data_requests` collection and must be acted on
within the DPDP/GDPR deadline configured in `SystemSetting`. The system does not automatically
execute erasure within a deadline — the compliance officer must action it.

---

## 6. What was actually observed (evidence)

The following limitations were directly observed in unit tests or during development. No finding
is inferred or guessed:

| Observation | Test / evidence | Phase |
|---|---|---|
| Calibration lower bound degrades with small N | `test_fusion_calibration.py` Clopper-Pearson fixture | 39 |
| `FUSION_NOT_READY` 503 blocks all candidates | `test_fuse.py` missing artifact | 39 |
| Look-alike penalty boundary at 0.65 and suppress at 0.88 | `test_hard_negatives.py` | 40 |
| Non-match sweep at 2 min | `test_track_state.py` sweeper unit test | 36 |
| `DRIFT_MONITORING_UNAVAILABLE` pauses auto-verify | `verification-policy.spec.ts` readiness gate | 42c |
| Clock offset correction degrades plausibility | `test_plausibility.py` offset fixture | 38 |
| Spot-check seeded sequence is reproducible | `verification-policy.spec.ts` seeded `SpotCheckService` | 42c |
| Four-eyes blocks single-reviewer confirm | `reviews-feedback.spec.ts` | 45 |
| Auto-verified sightings never promote | `reviews-feedback.spec.ts` `ml_verified` block | 45 |
| Hash-chain tamper detected at row edit and row delete | `audit-ledger.e2e-spec.ts` | 19 |
