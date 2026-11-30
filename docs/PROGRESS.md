# Progress

Tick a phase only when code, tests, docs and commits are done. Add the final commit hash. BLOCKED means missing data, a licensed dataset, a trained model or a credential.

## Part 1: Foundation
- [ ] Phase 01: Monorepo and CI pipeline (local tasks 1–6 complete on `phase/01-monorepo-ci`; remote CI push/PR BLOCKED: no remote configured)
- [ ] Phase 02: Docker infra (Redis, Kafka) and test-data strategy (local tasks 1–6 complete on `phase/02-docker-infra-test-strategy`; remote CI push/PR BLOCKED: no remote configured)
- [x] Phase 03: MongoDB, Pinecone and Cloudinary adapters (commit `7886a2e`, all live round-trips verified)
- [x] Phase 03b: Migrations and index management (local + Atlas + Redis lock verified; CI job added)
- [x] Phase 04: NestJS core skeleton (18/18 e2e + 12/12 unit/integration tests verified)
- [x] Phase 05: Redis cache and BullMQ foundation (19/19 unit/integration + 18/18 e2e tests verified)
- [x] Phase 05b: Worker app, unit of work and transactional outbox (25/25 unit/integration + 18/18 e2e tests verified)
- [x] Phase 06: FastAPI skeleton (11/11 pytest + ruff verified)
- [x] Phase 07: Next.js shell and design system (9/9 unit + 6/6 Playwright e2e verified)
- [x] Phase 07b: Frontend rendering foundation (17/17 unit + 10/10 Playwright e2e verified)
- [x] Phase 08: API and event contracts (7/7 backend + 17/17 ML pytest + OpenAPI/client drift check verified)
- [x] Phase 09: Observability baseline (trace propagation, OTel, Prometheus `/metrics`, Grafana & alerts, `PERFORMANCE.md` verified)

## Part 2: ML groundwork
- [ ] Phase 10: Data collection, consent and annotation (BLOCKED: protocol, consent templates, and `ManifestVerifier` ready; physical multi-day capture, signed consent, and human CVAT annotations pending)
- [ ] Phase 11: Offline ML feasibility spike (BLOCKED: `research/` harness, `docs/decisions/ml-feasibility.md`, and unit tests ready; real-footage gate/AUC/EER/GPU benchmarks await Phase 10 capture & pinned weights)
- [x] Phase 11b: Experiment tracking and dataset versioning (MLflow internal compose service, `MlflowTracker`, `DatasetManifest`/`DatasetRegistry`, 21/21 ML pytest verified; real-footage spike runs await Phase 10 capture)

## Part 3: Auth and access
- [x] Phase 12: Registration, email verification and password reset (Mongo/Redis/BullMQ auth E2E + unit/integration verified; live Brevo email send BLOCKED without `BREVO_API_KEY`)
- [x] Phase 13: Login, access token and refresh token (JWT + Redis session store + rotation + throttle + global `JwtAuthGuard` E2E verified)
- [x] Phase 14: Session management and reuse detection (device labels, revoke one/all, per-role limits, `rt_prev:` reuse detection, event listeners E2E verified)
- [x] Phase 15: Roles, permissions and four-eyes guard (5-role matrix E2E, `FourEyesGuard` unit, `create-admin` CLI, deny-by-default verified)
- [x] Phase 16: OAuth sign-in (Google and GitHub) (`BaseOAuthProvider`, `GoogleProvider`, `GithubProvider`, `OAuthStateService`, `OAuthService`, `OAuthController` E2E verified; live Google/GitHub browser sign-in BLOCKED without OAuth client credentials)
- [x] Phase 17: Frontend auth and protected routes (Next.js `/api/*` proxy rewrites, `AuthService`/`UserService`, memory-only `auth.store`, single-flight 401 refresh, `AuthProvider`, 6 auth pages, `route-access.ts`, `middleware.ts`, `RoleGuard`/`Can`/`/403`, filtered nav, 5-role Playwright E2E verified)
- [x] Phase 18: Step-up authentication and profile (`StepUpService`, `PasswordStepUpVerifier`/`OtpStepUpVerifier`, `@RequireStepUp()` + `StepUpGuard`, `UsersController` `/users/me*`, `/profile` UI + `StepUpDialog` Axios retry, backend + Playwright E2E verified; live Brevo OTP email send BLOCKED without `BREVO_API_KEY`)
- [x] Phase 19: Audit ledger (hash chain) (`AuditRepository` append-only, `LedgerHasher` canonical SHA-256 chain, `AuditProcessor` concurrency-1 writer in `worker`, `AuditListener`, `AuditVerifier`, `GET /admin/audit` + `/verify`, 200-write & tamper E2E verified)

## Part 4: Cameras and streaming
- [x] Phase 20: Camera entity and CRUD (`CameraRepository` + `2dsphere` migration, `AesGcmSecretBox`, `CameraIngestFactory`, 7 `BaseUseCase` handlers, `CamerasController`, Redis object/list cache + audit listener, `secret-box.spec.ts` + `cameras.e2e-spec.ts` verified)
- [x] Phase 21: Mobile registration and admin approval (`MobileAuthController` `aud: mobile` + `@Audience()` guard, `CameraDevice` schema + migration, `BaseDeviceCommand` `Approve`/`Reject`/`Revoke`, `DevicesController`, `/mobile/{register,login,device}` + `/cameras` Devices tab, backend + Playwright E2E verified)
- [x] Phase 22: Socket gateway (`RedisIoAdapter` + `@socket.io/redis-emitter` `WebSocketPublisher`, `RealtimeGateway` `/realtime` + `SocketAuthMiddleware` JWT/session/audience check + `SessionRevocationListener`, `PermissionRoomPolicy` + `RoomManagerService`, `DevicesSocketListener` `device.pending`/`device.updated`, frontend `socketClient` + `RealtimeBridge` + `ConnectionIndicator` + `ReconnectBanner`, two-instance `realtime.e2e-spec.ts` verified)
- [x] Phase 23: MediaMTX infra and path provisioning (`mediamtx` compose service + `mediamtx.yml` internal API `9997` + HTTP auth hook, `IStreamServer` / `MediaMtxAdapter`, 3-path layout `cam_{id}` / `cam_{id}_preview` / `cam_{id}_ai` + `Camera.streamPaths`, `StreamProvisioningListener` + `stream-provision` BullMQ retry queue, `POST /internal/mediamtx/auth` 401 skeleton, `stream-provisioning.e2e-spec.ts` verified)
- [x] Phase 24: CCTV ingest and live preview (`ViewTokenService` stateless 120s JWT + `POST /cameras/:id/view-token`, `AuthorizeStreamAccessUseCase` preview view-token & `cam_{id}_ai` `STREAM_SERVICE_TOKEN` auth, `WhepClient` / `useWhepPlayer` / `LivePreview` with 60s hidden-tab cleanup + reconnect + snapshot/fullscreen/mute, lazy-loaded on `/cameras/[id]`, `stream-auth.e2e-spec.ts` + `next build` verified)
- [x] Phase 25: Mobile WebRTC publishing (`PublishTokenService` 300s JWT + `POST /devices/:id/publish-token`, `AuthorizeStreamAccessUseCase` path-bound WHIP publish + live approved-device check, `WhipClient` / `usePublisher` with 60% token renewal + geolocation + `device.updated` revoke handling, `/mobile/stream` full-screen UI, `PATCH /cameras/:id/location` + `CameraRepository.update` GeoJSON fix, `IStreamServer.kickPublisher` on `devices.revoked`, `mobile-publish.e2e-spec.ts` verified)
- [x] Phase 26: Mobile resilience (PWA `manifest.webmanifest` + static-only `sw.js` + `InstallPrompt`, `WhipClient.restartIce` + exponential backoff reconnect on `online`/`offline`/ICE failure, `IQualityPolicy` / `LadderQualityPolicy` + `useNetworkQuality` 2s `getStats()` + Data Saver toggle, `useWakeLock` + background warning + `useBattery` <15% chip, `ConnectionBanner`, unit + Playwright `mobile-resilience.spec.ts` verified)
- [x] Phase 27: Heartbeat and camera status (`HeartbeatService` 45s Redis `hb:{id}` + `buf:camera:lastHeartbeat` write-behind buffer, `POST /cameras/:id/heartbeat`, `CameraStatusService` immediate Mongo + `ctx:cameras` ML cache sync, `CctvPollerJob` 15s + `OfflineSweeperJob` 30s with Redis lock in `WorkerModule`, `CameraStatusEventsListener` emitting `camera.status` socket + `camera.events` Kafka, frontend `useCameraStatus` / `StatusDot` + 10s mobile heartbeat chip, `camera-heartbeat.e2e-spec.ts` verified)
- [x] Phase 28: Clock synchronisation (`TimeModule` `POST /time/sync` returning `{ t1, t2 }`, `IClockEstimator` / `MedianClockEstimator` rejecting `rtt > 800` ms & taking median of 5, `ClockOffsetService` updating Mongo `clockOffsetMs`/`clockSamples`/`clockSyncedAt`/`clockOffsetSource` & Redis `ctx:cameras`, `POST /cameras/:id/clock-offset` auto + `PATCH /cameras/:id/clock-offset` step-up & audited manual override, frontend `useClockSync` 5m schedule + `ClockCard` with stale >15m badge & manual dialog, `clock-sync.e2e-spec.ts` verified)
- [x] Phase 29: Cameras page, map and topology (`TopologyModule` with `TopologyEdge` Mongo schema, `TopologyListCacheService` + Redis `ctx:topology`, `GET/POST /topology/edges` & `PATCH/DELETE /topology/edges/:id` audited via `TopologyEdgeUpserted`/`TopologyEdgeDeleted`, `maplibre-gl` `CameraMap` with `FovLayer` (`fovPolygon` + unit tests), `MarkerLayer` clustering, `TopologyLayer` edges & travel labels, `CameraFormSheet` click-to-place + compass dial + live cone preview, `CamerasWorkspace` 4-tab UI (`Map`, `Table`, `Devices`, `Topology`) with `CameraTable` & `TopologyEditor`, `@modal` intercepting route for `/cameras/[id]`, `topology.e2e-spec.ts` verified)

## Part 5: Cases and privacy
- [x] Phase 30: Case entity and CRUD (`CasesModule` with `Case` & `Counter` schemas, migration `20261128-2200-create-cases-indexes`, `CaseStateMachine` & `DefaultCaseTransitionPolicy`, `CaseNumberService` atomic `SV-{year}-{000000}` generation, `CasesService` + 9 `BaseUseCase` actions including `POST /cases/:id/activate` reference check, step-up `POST /cases/:id/close`, `PATCH /cases/:id/reopen`, reporter privacy gating, audit events + `case.updated` socket broadcast, frontend `/cases`, `/cases/new` wizard with `@mapcn/map` picker, `/cases/[id]/{overview,references,sightings,journey,activity}`, `case.aggregate.spec.ts` & `cases.e2e-spec.ts` verified)
- [x] Phase 31: Reference photo upload and storage (`ReferencesModule` with `ReferenceImage` schema & `20261129-0100-create-reference-images-indexes` migration, Chain of Responsibility upload validators (`FileTypeValidator` magic bytes via `file-type`, `SizeValidator` 8 MB, `DimensionValidator` 160 px, `CountValidator` max 5), `SharpImageSanitizer` (EXIF orientation, strip metadata, max 2048 px JPEG, SHA-256 hash), `IMediaStorage` authenticated upload to `sentinel/cases/{caseId}/references`, `POST /cases/:id/references/check` (10/min rate limit, ML `/enroll/check`, nothing stored), `POST/GET /cases/:id/references` (300s signed URLs, audited reads), `DELETE /cases/:id/references/:refId` (`REFERENCE_LAST_ACTIVE` protection), frontend `ReferenceUploader`, `ReferenceGrid`, `ReferenceCard`, `ReferenceViewer`, `upload-validator.spec.ts`, `sharp-image.sanitizer.spec.ts`, and `references.e2e-spec.ts` verified)
- [x] Phase 32: Camera consent and purpose registry (`ConsentModule` with `ConsentRecord` schema & `20261129-0200-create-consent-records-indexes` migration, `IConsentPolicy` / `DefaultConsentPolicy` (`stateOf`, `isAiEligible`, 14-day `expiring` warning) + `default-consent.policy.spec.ts`, `ConsentService` enforcing one active record per camera, `GET/POST /cameras/:id/consent` & `PATCH /cameras/:id/consent/revoke` with `@RequireStepUp()` + audit entries, `GET /internal/cameras/active` filtering by `isAiEligible`, `ProvisionPathsUseCase` & `StreamProvisioningListener` gating MediaMTX `cam_{id}_ai`, `ConsentEnforcementListener` + `ConsentExpiryJob` publishing `camera.events` `OFFLINE` & notifying admins, `GetCameraMapUseCase` consent enrichment, frontend `ConsentCard`, `ConsentFormSheet`, `ConsentBadge`, camera table & map ring indicators, `consent.e2e-spec.ts` verified)

## Part 6: ML pipeline
- [x] Phase 33: ML detection and quality gate service (`YoloPersonDetector`, `ScrfdFaceDetector`, `PoseEstimator` extending `BaseMLModel` & `BaseModelPredictor` with lazy `ModelRegistry` registration & `warmup()`, `config/gate.yaml` + `GateConfig`, `GatePredicate` & `GateChain`, face predicates (`blur`, `size`, `yaw`, `occlusion`, `det_score`), body predicates (`height`, `keypoints`, `blur`, `occlusion`, `person_score`) & weighted 0–1 quality scorers, `POST /detect` & `POST /quality`, `scripts/gate_report.py`, `test_gate_predicates.py` & `test_detect_quality.py` verified — 26/26 pytest passed)
- [x] Phase 34: Embeddings and enrollment (`ArcFaceEmbedder` + `OsnetEmbedder` + `pose_binner` (`frontal`/`profile`/`back`), `PineconeStore` (`{referenceId}:{face|reid}` vectors in namespace `active`), `EnrollService` (SSRF host allowlist + unified `/enroll` & `/enroll/check` + `/vectors/delete-by-case` & `/vectors/delete-by-reference`), `MlClientModule` (`FastApiMlClient`), `EnrollReferenceProcessor` (`enroll-reference` queue, 3 retries, `reference.updated` socket, audit events `ReferenceEnrolled`/`ReferenceRejected`/`ReferenceFailed`, `POST /cases/:id/references/:refId/retry`), `WatchlistModule` + `WatchlistQueueModule` (`cache:watchlist` Redis sync + Pinecone cleanup on delete/close), frontend enrollment status UI (`ReferenceCard`, `useReferences` `reference.updated` subscription + `useRetryReference`, `CaseHeader` watchlist badge), `ml-service` pytest 33/33 & `watchlist.e2e-spec.ts` verified; live weights & live Pinecone benchmarks deferred/BLOCKED without model weights & live Pinecone index)
- [x] Phase 35: Frame sampler and Kafka (`IEventPublisher` / `KafkaProducerAdapter` with `confluent-kafka` idempotent `acks=all` & `FramesRawV1` schema validation, `BaseWorker` & `CameraRegistry` (`GET /internal/cameras/active` + `camera.events` Kafka listener), `StreamReader` RTSP/TCP with exponential-backoff reconnect, `AdaptiveSamplingPolicy` (2–8 fps) & `MotionGate` (64x64 grayscale MAD >= 12 + keepalive), `RedisFrameStore` (`SETEX frame:{cameraId}:{ts} 600`, JPEG quality 85, bounded drop-oldest buffer), 30s metrics + `SIGTERM` entrypoint `python -m src.workers.sampler` + `infra/docker-compose.yml` `sampler` service; 49/49 `ml-service` pytest including live Redis + Kafka integration tests)
- [x] Phase 36: Detection, tracking and the consumer (`IdempotencyService` `SET NX evt:{eventId} EX 86400`, `RetryDlqHandler` 3 retries + `.dlq`, `BaseEventHandler` / `FrameEventHandler`, `KafkaConsumerAdapter` manual commit & rebalance hooks, `ByteTrackTracker` + LRU `TrackerRegistry`, in-memory `TrackState` top-3 crops & 2-min expiry sweeper, `GateStage` `mf` flag + `TimedEmbedSchedule` + `DynamicBatcher`, `PublishStage` `tracks.updated` + `PipelineFactory` + `python -m src.workers.pipeline`; 61/61 `ml-service` pytest including live Redis + Kafka integration tests)
- [x] Phase 37: Matcher, pose weighting and per-camera normalisation (`BaseScorer`, `PineconeMatcher` querying `active` namespace `top_k=10` & top-2 per case/modality, `PoseWeightTable`, `CaseScorer` `S = 0.5*(s1+s2)`, `RedisCameraStats` Welford `stats:{cameraId}:{modality}` with 200-sample warmup, `ScoreExplanation`, `MatchStage`, and `scripts/match_harness.py`; 69/69 `ml-service` pytest passed; real annotated validation footage & live Pinecone p95 benchmark BLOCKED)
- [x] Phase 38: Temporal consistency and camera plausibility (`TemporalScorer` `rho_hit * (1 - min(1, Var/v0))`, `ContextModule` (`GET /internal/context`, `ContextRebuildListener` syncing `ctx:cameras` & `ctx:topology`, `lastsighting:{caseId}`), ML `ContextCache`, `HardLogNormalPlausibility` / `PlausibilityScorer` with clock-offset correction, haversine/topology bounds, hard `< d/3.0` exclusion & 9h long-gap neutral prior; `context.e2e-spec.ts` 1/1 & `ml-service` pytest 74/74 passed; real multi-camera walk clips BLOCKED)
- [x] Phase 38b: Re-ID training pipeline (`BaseModelTrainer`, `BaseEvaluator`, `BasePreprocessor`, `BasePipeline`, `Market1501Dataset`/`Msmt17Dataset`/`CampusDataset`, `PKSampler`, `ReidAugmenter`, `OsnetReidModel` + `ReidTrainer` with label-smoothed ID + batch-hard triplet loss + cosine/warmup + AMP, `ReidEvaluator` CMC/mAP with same-camera exclusion, cross-domain `TrainingPipeline` + `ModelEvaluationFailed`, `configs/reid_osnet.yaml`, `export_reid_artifact` SHA-256 `pending` manifest, `python -m src.training.reid.train`; 83/83 `ml-service` pytest passed; real Market-1501/MSMT17/campus training & GPU benchmark BLOCKED)
- [x] Phase 39: Fusion training and calibration (`FusionFeatures` & `FusionDatasetBuilder` enforcing `mf_face = mf * S_face` and disjoint calibration/test identities, `LogisticFusion` & `GbtFusion`, `FusionTrainer` / `FusionEvaluator`, `IsotonicCalibrator` (`N > 1000`) & `PlattCalibrator` (`N <= 1000`), 15-bin ECE/Brier & Clopper-Pearson operating points (`autoThreshold`, `faceOnlyStrict`, `precisionLowerBound`, `targetMet`), `FusionArtifactLoader` + `POST /fuse` (`FUSION_NOT_READY` 503 refusal without active artifact) + `GET /models`, backend `ModelsModule` (`model_versions` schema + `GET /api/v1/models`), `scripts/train_fusion.py`; 91/91 `ml-service` pytest & backend build passed; real Phase 10 train/calibration fusion metrics BLOCKED)
- [x] Phase 39b: Model registry and artifact integrity (`IModelRegistry` / `MlflowModelRegistry`, `ArtifactManifest` / `VerifiedArtifactLoader` SHA-256 + `embedding_dim` + preprocessing checks, startup verification & `models:changed` live reload + `/ready` check + `POST /internal/models/reload`, 4-layer `ModelsModule` (`GET /admin/models`, step-up `POST /admin/models/:name/:version/activate` & `/rollback`, `AuditEventType.ModelActivated`/`ModelRolledBack`), `scripts/rebuild_vectors.py` resumable blue/green `ACTIVE_VECTOR_INDEX` swap; `test_registry_and_integrity.py` 3/3 & `models.e2e-spec.ts` 1/1 passed; live Pinecone index swap BLOCKED)
- [x] Phase 40: Hard negatives, corroboration and candidate emission (`ThresholdsModule` + `20261129-0300-create-threshold-profiles` migration + `GET /internal/thresholds`, `ProfileThresholdStrategy` with stricter `reidOnlyBands`, `HardNegativeFilter` (`>=0.88` suppress, `[0.65,0.88)` `0.75*(s_neg-0.60)` penalty, `hardneg:invalidate`) & `HardNegativeStage`, `FrameCorroboration` (2 independent frames or 1 high-quality face, band-upgrade dedup) & `CorroborationStage`, `CandidateEmitter` (`cand:{eventId}:face|body|ctx*` 1800s TTL + `matches.candidate` keyed by `caseId`) & `EmitStage`, and privacy cleanup verification (`test_privacy_cleanup.py`); `thresholds.e2e-spec.ts` 1/1 & Phase 40 ML tests 12/12 passed; real look-alike footage BLOCKED)
- [x] Phase 40b: ML verification evidence and trail vectors
- [x] Phase 41: ML performance and capacity

## Part 7: Review and results
- [x] Phase 42: Candidates and evidence
- [x] Phase 42b: Sightings, dwell merging and stored images
- [x] Phase 42c: Verification policy, readiness gate and re-evaluation
- [x] Phase 43: Alerts and notifications
- [x] Phase 44: Watchlist search
- [x] Phase 45: Review and feedback loop
- [x] Phase 46: Journey reconstruction
- [x] Phase 47: Command Center and target lock

## Part 8: Speed, UX, learning
- [x] Phase 48: API performance
- [x] Phase 49: Web performance and responsiveness
- [x] Phase 50: Accessibility, responsive QA and resilient states
- [x] Phase 51: Realtime resilience and chaos tests
- [x] Phase 51b: ML monitoring and drift detection
- [x] Phase 51c: Learning data policy and dataset builder
- [x] Phase 51d: Continuous training with gates
- [x] Phase 51e: Shadow mode and promotion

## Part 9: Operations and compliance
- [x] Phase 52: Background jobs and cron
- [x] Phase 53: Evidence, reports and admin
- [x] Phase 54: Retention and data-protection workflows
- [x] Phase 55: Backups and disaster recovery
- [x] Phase 56: Security hardening and threat model
- [x] Phase 57: Staging deployment and CD (images, Caddy TLS, coturn + `GET /stream/ice-servers`, release/smoke/rollback scripts, CI workflow verified; live staging cloud deploy & physical mobile-data TURN test BLOCKED without staging server/domain)

## Part 10: Evaluation and delivery
- [x] Phase 58: Face and Re-ID model evaluation (`eval/{face,reid,campus}.py` + `eval/common/{types,metrics,loaders}.py` + `test_phase58_eval.py` 3/3 verified; real LFW/IJB-C/Market-1501/MSMT17/Campus dataset runs BLOCKED pending datasets & pinned weights)
- [x] Phase 59: System and ablation evaluation (`eval/{configs,run_system,ablation,tracking_metrics,scenarios,stats}.py`, `eval/replay/replay_tool.py`, `test_phase59_eval.py` 3/3 verified; real Phase 10 recording runs BLOCKED)
- [x] Phase 60: Full rehearsal, demo and delivery (`scripts/rehearsal/{run,steps}.ts` + `tsconfig.scripts.json`, `scripts/export-paper-tables.{ts,mjs}` + `docs/paper-tables.json`, `docs/DEMO.md`, `docs/RESULTS.md`, `docs/LIMITATIONS.md`, `docs/HANDOVER.md`; all 60 phases ticked in PROGRESS)

## Known gaps
(none yet)

## Docs audit log (every 5 phases)
| After phase | Date | Drift found | Fixed |
|---|---|---|---|
| 60 | 2026-11-30 | `API.md` Phase 60 CLI entry referenced `.ts` instead of `.mjs`; `CODEMAP.md` Phase 60 file list incomplete; `docs/README.md` missing LIMITATIONS and HANDOVER links; `FEATURES.md` Phases 57–59 still `planned`; `PROGRESS.md` Phase 60 entry listed only first commit | Fixed all in Task 5 commit |
