# Decisions (ADR log)

- **ADR-001 Monorepo with `backend/`, `frontend/`, `ml-service/`; only generated contracts are shared.**
- **ADR-002 NestJS for business logic, FastAPI for ML.** FastAPI never duplicates business logic.
- **ADR-003 MongoDB, Pinecone, Redis.** Mongo is truth, Pinecone vectors only, Redis temporary and coordination.
- **ADR-004 Sessions in Redis.**
- **ADR-005 Separate face and Re-ID vector spaces**, combined only at fusion.
- **ADR-006 Cloudinary for images, evidence, reports; S3 or R2 only for recordings.**
- **ADR-007 Kafka for frame pointers and pipeline events; frames in Redis with TTL.**
- **ADR-008 Non-match biometrics never persisted.** Per-case hard negatives and trail vectors are deleted with the case.
- **ADR-009 (updated) Verification is automatic where confident and human where in doubt.** ML supplies evidence; the verification module decides; auto-verification is on by default per case but runs only when the readiness gate passes; critical cases never auto-confirm; no auto-accept after a timeout; spot checks, kill switches and automatic pause apply.
- **ADR-010 Write-behind for non-urgent writes; important state written directly.**
- **ADR-011 (updated) Clean architecture per backend module** (domain, application, infrastructure, presentation), one use case per action, base classes in `backend/libs` (repository, caches, publisher, processor, gateway), DI tokens per feature, import boundaries checked in CI.
- **ADR-012 Black and white minimal UI.**
- **ADR-013 (settled: option A) Authenticated data is fetched on the client** with the access token in memory; no server-side session or server auth fetching.
- **ADR-014 Migrations are the only way to change schema or indexes.**
- **ADR-015 MLflow is a tooling store, not application data.**
- **ADR-016 Models load only from verified artifacts; activation and rollback are audited.**
- **ADR-017 New embedder version means a new vector index and a blue and green swap.**
- **ADR-018 No default fusion weights.** No candidates until a calibrated artifact is active.
- **ADR-019 Three stream paths per camera.**
- **ADR-020 Consent gates AI processing per camera.**
- **ADR-021 ML owns enrollment upserts; the API deletes and reconciles.**
- **ADR-022 Search matches uploaded photos against the watchlist only.**
- **ADR-023 mapcn (MapLibre) for maps.**
- **ADR-024 Worker app and transactional outbox.** Processors, cron, Kafka consumers and the relay run in `backend/apps/worker`; events are published at-least-once after commit.
- **ADR-025 Tracking continues while a case is active or found; only an admin or investigator closes it; a case is a draft until an accepted reference exists.**
- **ADR-026 Times are stored in UTC only; local dates are derived at read time.**
- **ADR-027 Only human-confirmed sightings promote references.**
- **ADR-028 Sighting images and trail vectors are stored for comparison; dwell time is merged first.**
- **ADR-029 Self-learning is offline and gated:** gold labels only, replay data, GPU lease, gates, shadow mode, approval; optional auto-activation only for calibration and fusion.
- **ADR-030 Test helpers live in `support`; no `mocks` folders.**

### ADR-031: Vendor Adapter Pattern & Boundary Enforcement
- Date: 2026-11-28
- Context: External datastores (MongoDB, Pinecone, Cloudinary) must be swappable and isolated from business/domain logic, with uniform retryable error handling.
- Decision: Define small interfaces (`IRepository<T>`, `IVectorStore`, `IMediaStorage`) and DI tokens (`VECTOR_STORE`, `MEDIA_STORAGE`) in `backend/libs`. Adapters (`PineconeAdapter`, `CloudinaryAdapter`) wrap vendor SDKs, translate errors into `InfraError` (`retryable` for timeouts/429/5xx), and `dependency-cruiser` enforces that vendor SDKs are never imported outside `backend/libs/infrastructure` or `backend/scripts`.
- Consequences: Business modules depend only on interfaces and tokens; contract tests verify adapter behaviour against real services.

### ADR-032: Umzug with Custom Mongo Storage & Redis Lock for Migrations
- Date: 2026-11-28
- Context: Schema evolution, indexes, and TTL rules must be versioned, reversible, TypeScript-native, and safe under concurrent deployments (`autoIndex: false`).
- Decision: Use `umzug` with a custom `MongoMigrationStorage` recording `{ name, appliedAt, checksum }` in `migrations`, wrapped in a Redis distributed lock (`lock:migrate`, 10-min TTL) for `migrate:up`, paired with `migrate:drift` comparing Mongoose `schema.indexes()` against live `listIndexes()`.
- Consequences: No runtime `autoIndex`; every collection/index change is code-reviewed, reversible, and drift-checked in CI.

### ADR-033: Write-Behind Buffer & Versioned List Cache
- Date: 2026-11-28
- Context: High-frequency counters/stats would overload MongoDB if written synchronously, and filtered list caches cannot be invalidated cleanly with wildcard `KEYS`/`SCAN`.
- Decision: Use `WriteBehindBuffer` (`HINCRBY` into `buf:{name}`, atomic `RENAME` to `buf:{name}:processing` during drain, `DEL` only after handler success) and `BaseListCacheService` (O(1) `INCR` on `cache:{ns}:list:ver` instead of prefix scans).
- Consequences: Crash-safe batch flushing and O(1) list cache invalidation.

### ADR-034: Next.js Shell Design System & Client Query Plumbing
- Date: 2026-11-28
- Context: The web shell must enforce a minimal black-and-white design system, responsive desktop/mobile navigation, and consistent API envelope unwrapping while keeping authenticated data fetching on the client.
- Decision: Use Server Component layouts (`(dashboard)`, `(auth)`, `(mobile)`, `(public)`) with client islands (`Sidebar`, `Topbar`, `BottomTabs`, `CommandPalette`), Tailwind v4 CSS variables (`#ffffff`/`#0a0a0a` inverted in `.dark`), Zustand (`useUiStore`), TanStack Query (`createQueryClient`, `qk`), and Axios (`apiClient`, `BaseApiService`, `ApiError`) unwrapping `{ success, data, error }`.
- Consequences: Zero mock/placeholder data in route stubs, uniform error handling across future feature modules, and verified desktop (1280px) + mobile (390px) shell rendering.

### ADR-035: Server-Only Boundaries & Parallel Slot Error Isolation
- Date: 2026-11-28
- Context: Next.js App Router segments need consistent loading skeletons, isolated error recovery for parallel slots, and strict separation between server-only helpers (`API_ORIGIN`, uncached `serverFetch`) and client islands (which fetch authenticated data via in-memory access tokens per ADR-013).
- Decision: Enforce `import 'server-only'` in `frontend/src/server/*` paired with ESLint `no-restricted-imports` blocking `@/server/*` in shared/feature/infrastructure/error modules; wrap dynamic server slots (such as `/admin/system/@system`) in `<Suspense>` with matching skeletons and dedicated `error.tsx`/`default.tsx` files.
- Consequences: `serverFetch` automatically sets `cache: 'no-store'` whenever `Authorization` or `Cookie` headers are present, and a failing parallel slot renders `<SegmentError>` without breaking the parent layout.

### ADR-036: Contract-First OpenAPI & Dual-Validated Event Schemas
- Date: 2026-11-28
- Context: Frontend, NestJS backend, and Python ML service must never drift on REST payloads or Kafka event shapes.
- Decision: Export NestJS Swagger OpenAPI deterministically to `contracts/openapi.json`, generate `frontend/src/infrastructure/api/generated/schema.d.ts` via `openapi-typescript` (consumed only through `frontend/src/lib/api/http.ts`), and validate all 6 Kafka event families against `contracts/events/*.v1.json` in both NestJS (`AjvEventValidator` + `BaseEventHandler`) and ML (`ml-service/src/core/types/events.py` Pydantic v2 models), gated in CI with `git diff --exit-code` and round-trip sample tests.
- Consequences: Any unregenerated DTO/route change or invalid event schema fails CI immediately; breaking event changes require `v2` schemas and a consumer-first dual-read rollout.

### ADR-037: Offline ML Feasibility Spike (`BLOCKED` Pending Phase 10 Footage)
- Date: 2026-11-28
- Context: Before building production ML pipelines, candidate models (YOLO, SCRFD, ArcFace, OSNet) must be evaluated on real consented multi-day footage for gate pass rates, cross-camera separability (AUC/EER), and FP32/FP16 throughput.
- Decision: Built the isolated `research/` feasibility harness (`IEmbedder`, `pipeline.py`, `gate_rates.py`, `separability.py`, `benchmark.py`) and documented the `>= 20%` usable-face threshold for Re-ID-first cameras in `docs/decisions/ml-feasibility.md`. Actual numeric model selection and threshold ranges remain `BLOCKED` until Phase 10 capture and pinned weights are available.
- Consequences: Zero fabricated metrics; production pipelines will trace thresholds directly to `research/reports/` once unblocked.

### ADR-038: MLflow as Internal Tooling Store & Hashed Dataset Registry
- Date: 2026-11-28
- Context: Training and evaluation runs must be reproducible with exact parameters, metrics, artifacts, git SHA, seed, hardware, and dataset manifest SHA-256, without violating the single application database rule or exposing experiment UIs publicly.
- Decision: Run MLflow (`mlflow` compose profile, SQLite store + artifact volume, `expose: ['5000']` only — no public port) as an internal ML tooling store accessed via `IExperimentTracker` / `MlflowTracker`, enforcing `task/model/dataset/YYYYMMDD-n` naming and `DatasetManifest.load()` SHA-256 verification.
- Consequences: Experiment metadata is isolated from MongoDB application data; tampered dataset files fail manifest loading before any run starts; `mlflow_data` is backed up alongside infrastructure volumes.

## Phase 36: Per-camera ordering via Kafka partitioning (`cameraId`)
- Context: ByteTrack requires sequential frame order per camera (`TrackState` and `TrackerRegistry` are process-local).
- Decision: `frames.raw` and `tracks.updated` are keyed by `cameraId` so Kafka assigns each camera's partition to a single `ml-pipeline` consumer at a time, preserving per-camera ordering without cross-worker distributed locks.
- Consequences: `KafkaConsumerAdapter` commits offsets manually only after full pipeline execution (or DLQ routing after 3 retries), and `TrackerRegistry` resets tracks on rebalance/long gaps.

## Phase 37: Per-camera Welford normalisation & non-match definition
- Context: Raw cosine similarities vary across cameras due to lighting, compression, and angle.
- Decision: Maintain per-camera, per-modality Welford `{n, mean, m2}` scalars in Redis `stats:{cameraId}:{modality}` using only non-match samples (`top1 < non_match_ceiling` live, or `case_id not in present_case_ids` in offline evaluation), and skip z-score normalisation (`warming_up=True`) until `n >= 200`.
- Consequences: Cross-camera score distributions align once warmed up without storing any images or vectors in Redis.

## Phase 38b: Re-ID cross-domain training & validation-only selection
- Context: Public Re-ID benchmarks (Market-1501, MSMT17) suffer domain shift on local campus cameras.
- Decision: Standardise training behind `BaseModelTrainer`, `BaseEvaluator`, `BasePreprocessor`, and `BasePipeline`, train on public sets with ID+label-smoothing and batch-hard triplet loss, measure the domain gap on the frozen own-split validation set, optionally fine-tune at `lr=1e-5`, and select/export checkpoints strictly on validation metrics with SHA-256 manifests marked `pending`.
- Consequences: Failed validation gates raise `ModelEvaluationFailed` and export nothing; test splits remain untouched until Phase 58/59.

## Phase 39: Fusion calibration & strict no-artifact refusal
- Context: Raw logistic/GBT scores are not calibrated probabilities and cannot support precision-constrained auto-verification thresholds without calibration.
- Decision: Train on the train split only, calibrate on a strictly identity-disjoint calibration split (Isotonic for `N > 1000`, Platt otherwise), select `autoThreshold` and `faceOnlyStrict` using a 95% Clopper-Pearson lower bound, and refuse candidate emission (`FUSION_NOT_READY` 503 on `/fuse`) when no active calibrated artifact is loaded.
- Consequences: Guessed default weights are never used in production; unmet precision targets set `targetMet: false` and keep the readiness gate closed.

## Phase 39b: Hash-verified model loading & blue/green vector indexes
- Context: Silent or unverified model swaps risk embedding dimension mismatches or tampered artifacts.
- Decision: `VerifiedArtifactLoader` checks every manifest file's SHA-256, `embedding_dim`, and preprocessing config on startup and reload, refusing inference (`ARTIFACT_INTEGRITY_FAILED`) on mismatch; `ModelsService` requires step-up + audit ledger entries and publishes `models:changed` on Redis; embedding-version changes rebuild into `sentinel-{modality}-v{n}` and swap via `ACTIVE_VECTOR_INDEX` while keeping the old index for rollback.
- Consequences: Tampered artifacts fail closed; activations and rollbacks take effect without restarting ML.

## Phase 41: Inference backend Strategy & parity gate
- `TorchBackend`, `OnnxBackend`, and `TensorRtBackend` implement `IInferenceBackend` / `BaseModelPredictor` selected via `EMBEDDER_BACKEND=torch|onnx|trt`.
- ONNX/TensorRT exports are permitted only if `check_embedding_parity` passes `mean_cosine >= 0.999` on 1000 crops; `EMBEDDER_BACKEND=torch` remains the instant rollback path.

## Phase 48: Keyset pagination, weak ETags, and pool tuning
- `BaseRepository.findPage` uses `KeysetPaginator` (`{ts, id}` base64url cursor, `MAX_PAGE_SIZE=100`) instead of `skip()` on large collections (`candidates`, `notifications`, `audit_ledger`).
- Global `ETagInterceptor` computes weak ETags from `count` and `max(updatedAt)` for list responses and returns `304` on matching `If-None-Match`.
- MongoDB pool (`maxPoolSize=50`, `minPoolSize=5`), Redis (`enableAutoPipelining=true`, `enableReadyCheck=true`), and Kafka (`allowAutoTopicCreation=false`, `acks=1`) are tuned with `WriteBehindBuffer` for non-urgent telemetry writes.

## Phase 49: Frontend code splitting, virtualisation & optimistic cache
- MapLibre (`LazyCameraMap`, `LazyJourneyMap`, `TopologyEditor`) and WebRTC (`LazyLivePreview`) are loaded via `next/dynamic(..., { ssr: false })` with matching-size skeleton fallbacks.
- Tables exceeding 50 rows (`CandidateTable`, `CameraTable`, `DataTable`) virtualise via `VirtualList` (`@tanstack/react-virtual`, `44px` fixed rows).
- Reversible alert read mutations use `useOptimisticAction` with snapshot rollback and `toast.error` on failure; `qk` centralises TanStack Query keys (`staleTime: 15_000` for alerts).

## Phase 51c: Gold-only training datasets & case-disjoint splits
- `GoldLabelPolicy` restricts weight-training datasets to `human_confirmed`, `human_rejected`, and `spot_check` labels; `auto_verified` labels without human review are excluded.
- `DatasetBuilderService` reads strictly from stored `evidence` of `cases` with `allowTraining: true` (default `false`), assigns case-disjoint `train`/`val`/`test` splits, and sets `expiresAt`; withdrawing consent soft-deletes referencing datasets.

## Phase 51d: Gated continuous training with replay & GPU lease
- `TrainingScheduler` skips runs with explicit reasons when gold labels/cases/intervals are unmet; `FusionRetrainer` and `ReidFineTuner` mix original training replay data (`replay_ratio`).
- `GpuLease` (`lock:gpu:training`) yields whenever live inference p95 exceeds `300 ms`; `GateRunner` blocks registration on frozen-test regression, unimproved holdout, ECE breach, or per-camera regression, and `register_pending_artifact` never auto-activates weights.

## Phase 58: Face & Re-ID Evaluation Protocol (`BLOCKED` Pending Datasets & Weights)
- `eval/{face,reid,campus}.py` implement `BaseEvaluator` (`FaceEvaluator`, `ReidEvaluator`, `CampusEvaluator`) producing deterministic `EvalResult` JSON and `TESTING.md` Markdown rows with model name, weights SHA-256, hardware, date, and exact command.
- Public-vs-campus domain gap and alternative Re-ID backbone selection (`BoT`/`TransReID`/`CLIP-ReID` per `docs/decisions/ml-feasibility.md`) remain `BLOCKED` until Phase 10 campus splits, LFW/Market-1501/MSMT17 datasets, and pinned ArcFace/OSNet weights are present.

## Phase 59: System Configurations, Ablations & Statistical Protocol
- `eval/configs.py` (`A_face`, `B_reid`, `C_fusion`, `D_full`) and `eval/ablation.py` evaluate identical test splits with thresholds selected strictly on calibration; `eval/stats.py` enforces 5-seed mean/SD, 1000-resample identity bootstrap CIs, exact Clopper-Pearson CIs, and McNemar with Holm-Bonferroni correction.
- Live operational metrics (`time_to_alert_p50/p95`, `false_alerts_per_camera_hour`, `reviewer_minutes_per_true_candidate`) and scenario breakdowns remain `BLOCKED` until Phase 10 consented recordings are available.
