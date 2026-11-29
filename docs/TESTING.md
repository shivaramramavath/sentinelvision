# Testing

## Strategy
| Level | Tools | Scope |
|---|---|---|
| Unit | Jest, Vitest, pytest | use cases, policies, strategies, formulas, base classes through concrete subclasses |
| Integration | Jest, Supertest, HTTPX against real Docker services | repositories, queues, outbox, consumers, caches (write and read paths) |
| Contract | OpenAPI diff, event schema tests | API and Kafka contracts |
| E2E | Playwright (desktop and 390 px) | auth per role, device approval, photo-gated case opening, sighting verification |
| ML | pytest, eval scripts | gate, embedders, matcher, evidence, fusion, calibration, registry, training gates |
| Pipeline | real recorded multi-day replay | detection to sighting to route with per-stage scores |
| Performance | k6, Lighthouse CI, ML load test | budgets in PERFORMANCE.md |
| Resilience | chaos and soak | recovery without manual repair; outbox delivery |
| Security | authorisation, abuse, scans | IDOR, JWT, upload, SSRF |

Rules: no mocks of our own code; real infra with isolated namespaces; helpers in `support`, real data in `fixtures`; every phase records results here.

## Test isolation scheme
Every integration test run uses `withTestNamespace()` (`backend/test/support/namespace.ts`) or `test_namespace` (`ml-service/tests/conftest.py`):
- MongoDB database: `sentinel_test_{runId}`
- Redis DB index: `15`, key prefix: `t:{runId}:` (teardown scans and deletes only `t:{runId}:*`)
- Kafka topic prefix: `test.{runId}.`
- Pinecone namespace: `test`
- Cloudinary folder: `sentinel/test`
- Large or sensitive real data stays outside Git (`tests/data/README.md`).

## ML and verification evaluation protocol
- Splits: train, validation, calibration, test with disjoint identities (and disjoint cases for learning data), frozen manifest with hashes; recordings include multi-day sessions, a midnight crossing, clothing changes and look-alike pairs.
- Thresholds are chosen on calibration only; the test set is used once (phase 59).
- Metrics: face TAR at FAR 1e-3 and 1e-4; Re-ID Rank-1 and mAP; fusion precision, recall, F1, FMR at 1% and 0.1%, ECE (15 bins), Brier; tracking IDF1 and MOTA; operational time-to-alert p50 and p95, false alerts per camera-hour, reviewer minutes per true candidate.
- **Auto-verification tier:** auto-accept precision with a Clopper-Pearson lower bound, coverage (share automated), human workload, override rate, behaviour across day gaps.
- Learning: gate reports (frozen test not worse, recent holdout better, ECE, per-camera), shadow agreement.
- Statistics: five seeds, mean and SD, 95% bootstrap CIs over identities, Clopper-Pearson for rates, McNemar with Holm-Bonferroni.
- Expect a drop from public benchmarks to your cameras; report the gap.

## Commands
- Workspace tests: `pnpm test` (`pnpm --filter frontend test`, `pnpm --filter backend test`, `pnpm test:ml`)
- Workspace lint & boundaries: `pnpm lint` (`pnpm -r lint`, `pnpm lint:ml`, `pnpm lint:boundaries`)
- Workspace format check: `pnpm format:check`
- Workspace build: `pnpm build`

## Results log
| Phase | Date | Tests run | Result | Notes |
|---|---|---|---|---|
| 01 | 2026-11-28 | `pnpm lint`, `pnpm test`, `pnpm build`, health checks on ports 3000/4000/8000 | Passed | 1 test per app (backend, frontend, ml-service); remote CI push BLOCKED (no remote) |
| 02 | 2026-11-28 | `docker compose up`, `create-topics.sh` x2, Kafka round-trip, `pnpm lint`, `pnpm test` (Redis DB 15 isolation) | Passed | Both containers healthy; 10 topics idempotent; remote CI push BLOCKED (no remote) |
| 03 | 2026-11-28 | `env.schema.spec.ts` (4), `mongo-repository.spec.ts` (Atlas), `pinecone.adapter.spec.ts` (`test` ns), `cloudinary.adapter.spec.ts` (authenticated upload + signed URL + delete), `infra:pinecone` x2, startup ping | Passed | All 9 backend tests passed (Mongo, Pinecone, Cloudinary, Redis DB 15, unit) |
| 03b | 2026-11-28 | `migrate:up/status/drift/down` on clean Atlas DB, `migration-helpers.spec.ts`, `index-drift.spec.ts`, `migration-lock.spec.ts` (concurrent Redis lock) | Passed | All 12 backend tests passed; drift check catches manual index; lock prevents double-apply |
| 04 | 2026-11-28 | `security-versioning.e2e-spec.ts` (2), `logging-request-id.e2e-spec.ts` (2), `envelope-errors.e2e-spec.ts` (6), `validation.e2e-spec.ts` (3), `health-readiness.e2e-spec.ts` (3), `swagger-shutdown.e2e-spec.ts` (2) | Passed | 18/18 e2e tests passed; `/api/v1/health` p95 < 50ms; `/health/ready` 503 when Redis unreachable; Authorization redacted |
| 05 | 2026-11-28 | `cache.spec.ts` (2: 50-caller stampede + O(1) list version), `redis-lock.spec.ts` (1), `queue-factory.spec.ts` (1), `base-processor.spec.ts` (2: 3-attempt retry + final failure), `base-publisher.spec.ts` (2), `write-behind-buffer.spec.ts` (2: 100 increments + crash recovery) | Passed | All 19 unit/integration tests + 18 e2e tests passed against real Redis |
| 05b | 2026-11-28 | `unit-of-work.spec.ts` (1: Atlas tx commit & abort), `base-use-case.spec.ts` (1), `outbox-delivery.spec.ts` (4: crash recovery, 2-worker race, stale claim reclaim, permanent failure + metrics), `worker:start` boot check | Passed | All 25 unit/integration tests + 18 e2e tests passed against real Atlas & Redis |
| 06 | 2026-11-28 | `test_health.py` (1), `test_namespace_isolation.py` (1), `test_settings_and_errors.py` (2), `test_readiness.py` (2: real Redis/Kafka/Pinecone + 503 on unreachable Redis), `test_service_auth.py` (1), `test_model_registry.py` (2), `test_pipeline_runner.py` (2) | Passed | 11/11 pytest tests + ruff check passed |
| 07 | 2026-11-28 | `pnpm --filter frontend lint`, `typecheck`, `test` (`page.test.tsx`, `api-client.test.ts`, `shared-components.test.tsx`), `build`, `test:e2e` (`shell.spec.ts` desktop 1280px & mobile 390px) | Passed | 9/9 Vitest unit tests + 6/6 Playwright E2E tests passed; Lighthouse CLI not installed locally |
| 07b | 2026-11-28 | `pnpm --filter frontend lint` (+ `no-restricted-imports` check), `typecheck`, `test` (17 unit), `build`, `test:e2e` (`shell.spec.ts` + `rendering.spec.ts`), live API + Redis stop/start slot isolation check | Passed | 17/17 Vitest + 10/10 Playwright E2E passed; CLS < 0.1; Redis stop broke only `@system` slot and Retry recovered |
| 08 | 2026-11-28 | `pnpm contracts:export`, `pnpm contracts:gen`, `git diff --exit-code` drift check, `event-contracts.spec.ts` (7), `test_event_contracts.py` (6), `pnpm --filter backend build/lint`, `pnpm --filter frontend lint/typecheck/test/build`, `pnpm test:ml`, `pnpm lint:ml`, `pnpm format:check` | Passed | 0 OpenAPI/client drift; 7/7 backend + 17/17 ML pytest contract tests passed |
| 09 | 2026-11-28 | `trace-propagation.spec.ts` (2), `metrics.spec.ts` (1), `slow-log.spec.ts` (1), `test_metrics.py` (1), `docker compose --profile observability config`, `pnpm --filter backend build/lint`, `pnpm --filter frontend lint/typecheck/test`, `pnpm test:ml`, `pnpm lint:ml`, `pnpm format:check` | Passed | All unit, API, lint, build, and compose config checks passed; live Prometheus/Grafana container scrape not started in this run |
| 10 | 2026-11-28 | `research/tests/test_verify_manifest.py` (2) | BLOCKED (partial) | `ManifestVerifier` unit tests passed; real consented multi-day recording, signed consent register, CVAT annotations, and encrypted footage storage are BLOCKED pending physical capture |
| 11 | 2026-11-28 | `research/tests/test_feasibility_harness.py` (3) | BLOCKED (partial) | Feasibility math/CSV harness unit tests passed; real-footage gate pass rates, AUC/EER, and GPU FP32/FP16 benchmarks are BLOCKED pending Phase 10 footage & pinned weights |
| 11b | 2026-11-28 | `test_experiment_tracking.py` (3: run naming/tag validation, `DatasetManifest.load` tamper detection, real local SQLite `MlflowTracker` params/metrics/artifact/hash round-trip), `docker compose --profile mlflow config` | Passed | 21/21 ML pytest + 5/5 research pytest + ruff passed |
| 12 | 2026-11-28 | `users-repository.spec.ts` (1, Atlas), `password-policy.spec.ts` (3), `mail-adapter.spec.ts` (3), `auth-registration.e2e-spec.ts` (1 full flow: register, anti-enum, single-use verify, 3/hr resend limit, forgot/reset, domain events), `contracts:export` + `contracts:gen` | Passed (live Brevo send BLOCKED) | All unit, Atlas integration, and E2E tests passed; live Brevo email delivery BLOCKED (`BREVO_API_KEY` not set) |
| 13 | 2026-11-28 | `token-service.spec.ts` (2), `redis-session-store.spec.ts` (1, Redis DB 15), `auth-login.e2e-spec.ts` (1 full flow: login, `sv_rt` cookie flags, `/me`, refresh rotation, logout immediate invalidation, 5-failure throttle, events), `contracts:export` + `contracts:gen` | Passed | Login 101 ms (< 300 ms budget); all unit, Redis integration, and E2E tests passed |
| 14 | 2026-11-28 | `auth-sessions.e2e-spec.ts` (1 full flow: `deviceLabel`, `GET /sessions`, `DELETE /sessions/:sid`, role limit eviction `SessionEvicted`, `rt_prev:` reuse detection `AUTH_REFRESH_REUSE`, `PasswordChanged` & `UserDisabled` revocation), `contracts:export` + `contracts:gen` | Passed | All E2E, build, lint, and format checks passed against real Atlas & Redis |
| 15 | 2026-11-28 | `four-eyes.guard.spec.ts` (1 covering all failure modes), `users-repository.spec.ts` (1, Atlas), `rbac-matrix.e2e-spec.ts` (1 full 5-role matrix against real Atlas/Redis + `/auth/permissions` + self/last-admin rules), `contracts:export` + `contracts:gen` | Passed | All unit, Atlas integration, and 5-role E2E matrix tests passed |
| 16 | 2026-11-28 | `auth-oauth.e2e-spec.ts` (1 full flow: tampered state, unverified email, new viewer, safe linking preserving investigator role, disabled user block, 60s one-time code exchange & reuse rejection, `LoginSucceeded` provider), `contracts:export` + `contracts:gen` | Passed (live provider login BLOCKED) | All E2E, build, lint, and format checks passed; live Google/GitHub browser OAuth BLOCKED (`GOOGLE_*` / `GITHUB_*` credentials not set) |
| 17 | 2026-11-28 | `auth-refresh.test.ts` (2: single-flight 401 refresh + memory-only storage + `canAccess`), `frontend/tests/e2e/auth.spec.ts` (6 Playwright tests against real API: anonymous redirect, LCP < 2.5s, 5 roles, silent refresh on reload, logout, zero tokens in storage) | Passed | 19/19 Vitest unit tests + 6/6 Playwright desktop E2E tests passed against live NestJS API + Atlas + Redis |
| 18 | 2026-11-28 | `auth-step-up.e2e-spec.ts` (1 full flow: 403 `AUTH_STEP_UP_REQUIRED`, OTP cooldown/limits, step-up via OTP & password, 5m expiry, `PATCH /users/me`, `POST /users/me/password` revoking other sessions), `profile-stepup.spec.ts` (Playwright `/profile` + `StepUpDialog` retry) | Passed (live Brevo OTP email BLOCKED) | All backend + Playwright E2E, build, lint, typecheck, and format checks passed; live Brevo OTP email delivery BLOCKED (`BREVO_API_KEY` not set) |
| 19 | 2026-11-28 | `ledger-hasher.spec.ts` (3: determinism, nested key-order independence, sensitivity), `audit-ledger.e2e-spec.ts` (1 full flow: auth events via `AuditListener`, 200 concurrent writes with zero gaps/forks, `GET /admin/audit` RBAC + search, `GET /admin/audit/verify` detecting row edit at seq 42 `hash` & row delete at seq 100 `gap`) | Passed | All unit, E2E, build, lint, contract sync, and format checks passed against Atlas & Redis DB 15 |
| 20 | 2026-11-28 | `secret-box.spec.ts` (2: AES-256-GCM round-trip, random IVs, tamper detection), `cameras.e2e-spec.ts` (1 full flow: RBAC matrix, encrypted `rtspUrlEncrypted` at rest, `CameraIngestFactory`, Geo bbox query, cached `/cameras/map` p95 < 50 ms across 20 runs, step-up `/reveal-rtsp`, soft delete) | Passed | All unit, E2E, build, lint, contract sync, and format checks passed against Atlas & Redis DB 15 |
| 21 | 2026-11-28 | `devices.e2e-spec.ts` (1 full flow: mobile register/verify/login, `aud` isolation, 1-device limit `409`, approve creates linked mobile camera, revoke ends operator sessions), `mobile-devices.spec.ts` (Playwright 390px mobile + 1280px admin live flow) | Passed (physical phone hardware BLOCKED) | All backend + Playwright E2E, build, lint, typecheck, and format checks passed; physical mobile phone hardware test not run (tested at 390x844 mobile viewport in Playwright) |
| 35 | 2026-11-29 | `ml-service` `pytest tests` (49/49 passed including `test_kafka_producer.py`, `test_camera_registry.py`, `test_stream_reader.py`, `test_sampling_and_motion.py`, `test_frame_store_and_drops.py`, `test_sampler_redis_kafka.py` against live Redis + Kafka) & `ruff check src tests` | Passed (live camera RTSP hardware BLOCKED) | Verified `frames.raw` keyed by `cameraId`, Redis `frame:{cameraId}:{ts}` TTL 600s, static scene skipping, paused Kafka drop-oldest backpressure, and unconsented camera exclusion; live physical camera RTSP stream not connected |
| 36 | 2026-11-29 | `ml-service` `pytest tests` (61/61 passed including `test_consumer_idempotency_dlq.py`, `test_load_detect_stages.py`, `test_bytetrack_registry.py`, `test_track_state.py`, `test_gate_embed_schedule.py`, `test_pipeline_consumer.py` against live Redis + Kafka) & `ruff check src tests` | Passed (live weights & real multi-day clip BLOCKED) | Verified duplicate `evt:{eventId}` idempotency, 3-retry DLQ routing without blocking, manual-commit restart recovery, ByteTrack multi-person IDs, 2-min `TrackState` sweeper, `mf` gate flag, and `tracks.updated` publish; live detector/embedder weights not in `MODEL_DIR` |
| 37 | 2026-11-29 | `ml-service` `pytest tests` (69/69 passed including `test_matcher.py`, `test_pose_and_case_score.py`, `test_camera_stats.py`, `test_explain_and_match_stage.py`, `test_match_harness.py`) & `ruff check src tests` | Passed (real validation footage & live Pinecone p95 BLOCKED) | Hand-computed `S = 0.5*(s1+s2)` & Welford mean/std verified; 200-sample warmup & synthetic cross-camera gap narrowing verified; real annotated validation footage & live Pinecone latency benchmark BLOCKED |
| 38 | 2026-11-29 | `ml-service` `pytest tests` (74/74 passed including `test_temporal.py`, `test_plausibility.py`), `ruff check src tests`, & `backend` `context.e2e-spec.ts` (1/1 passed) | Passed (real annotated multi-camera walk clips BLOCKED) | Hand-computed `TemporalScorer`, `HardLogNormalPlausibility` (5s jump=0, short jump=0, 9h gap=0.5, clock-offset degradation, missing context=0.5), and `GET /internal/context` verified; real annotated multi-camera walk clips BLOCKED |
| 38b | 2026-11-29 | `ml-service` `pytest tests` (83/83 passed including `test_base_training_classes.py`, `test_reid_datasets_and_augment.py`, `test_reid_trainer.py`, `test_reid_evaluator.py`, `test_cross_domain_protocol.py`, `test_reid_export.py`) & `ruff check src tests` | Passed (Market-1501, MSMT17, campus splits & GPU run BLOCKED) | Verified Template Method `BaseModelTrainer.fit()`, `PKSampler`, `ReidTrainer`, hand-computed CMC/mAP with same-camera exclusion, cross-domain `TrainingPipeline`, and SHA-256 `pending` artifact export; real dataset training & GPU ONNX parity BLOCKED |
| 39 | 2026-11-29 | `ml-service` `pytest tests` (91/91 passed including `test_fusion_features.py`, `test_fusion_trainer.py`, `test_fusion_calibration.py`, `test_fuse.py`), `ruff check src tests`, & `pnpm --filter backend build` | Passed (frozen Phase 10 fusion train/cal splits BLOCKED) | Verified 7-feature ordering, Logistic & GBT `FusionTrainer`, Isotonic/Platt selection, 15-bin ECE/Brier, Clopper-Pearson thresholds, `FUSION_NOT_READY` 503 refusal, and `ModelsModule`; real dataset Logistic vs GBT report metrics BLOCKED |
| 39b | 2026-11-29 | `ml-service` `pytest tests/unit/test_registry_and_integrity.py` (3/3) + `ruff check src tests scripts` + `backend` `models.e2e-spec.ts` (1/1) | Passed (live Pinecone index swap BLOCKED) | Verified SHA-256 tamper block, dim mismatch block, promote/rollback, startup reload, resumable vector rebuild & blue/green swap, and step-up + audit `models.e2e-spec.ts`; live Pinecone index creation/swap BLOCKED |
| 40 | 2026-11-29 | `ml-service` Phase 40 tests (`test_thresholds.py`, `test_hard_negatives.py`, `test_corroboration.py`, `test_candidate_emitter.py`, `test_privacy_cleanup.py`, `test_event_contracts.py` — 12/12 passed), `ruff check src tests`, & `backend` `thresholds.e2e-spec.ts` (1/1 passed) | Passed (real look-alike footage & live Pinecone `hardneg` BLOCKED) | Verified default `ThresholdProfile` migration + `GET /internal/thresholds`, hard-negative `>=0.88` suppression & `[0.65,0.88)` penalty, 2-frame corroboration + high-quality face pass + band-upgrade dedup, `cand:{eventId}:*` 1800s TTL, and 2-min non-match privacy sweep; real look-alike clip BLOCKED |

### Phase 39: Logistic vs GBT Fusion Comparison (frozen Phase 10 splits)
| Model | Precision | Recall | Recall @ 1% FMR | Recall @ 0.1% FMR | ECE (15 bins) | Brier | Status |
|---|---|---|---|---|---|---|---|
| LogisticRegression (`LogisticFusion`) | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | Pending frozen Phase 10 train/calibration splits |
| GradientBoosting (`GbtFusion`) | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | BLOCKED | Pending frozen Phase 10 train/calibration splits |

## Measured metrics (fill only with measured values)
| Metric | Value | Dataset | Hardware | Command | Date |
|---|---|---|---|---|---|
| [TBD] | | | | | |
| 40b | Unit + API (`test_verification_evidence.py`, `test_trail_and_compare.py`, `test_event_contracts.py`) | Passed locally with fake vector store and stubbed models; real multi-day annotated clip metrics `BLOCKED` (no live Pinecone or real multi-camera clips configured). |
| 41 | Unit (`test_perf_and_capacity.py`) | Passed locally (5/5); real 10-min GPU replay, 1h GPU leak check, and 1000-real-crop ONNX/TRT parity `BLOCKED` (no GPU/trained weights). |
| 42 | Unit (`candidates-evidence.spec.ts`) | Passed locally (3/3: Redis `SET NX` dedup + 3-retry DLQ, candidate ingest + `lastsighting`, expired Redis failure + SHA-256 verification + 300s signed URL audit); live Kafka/Mongo/Cloudinary load `BLOCKED` (p95 `< 300 ms` unmeasured in prod env). |
| 42b | Unit (`sightings.spec.ts`) | Passed locally (2/2: 10-candidate 5-minute dwell merge, across-midnight `localDate`, `camloc` snapshot survival, 160px thumb + SHA-256 + `TrailSyncProcessor` upsert/delete cleanup); live Mongo/Cloudinary/Pinecone E2E `BLOCKED`. |
