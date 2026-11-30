# Architecture

Status: target design. Mark each component `built` when its phase is verified. Layout details: `phases/01-CONVENTIONS.md`.

## 1. Components
| Component | Owns | Phases |
|---|---|---|
| Web (Next.js, `frontend/`) | Server Component shells, client islands, TanStack Query, Zustand (UI and auth state), socket client, mapcn map. Authenticated data is fetched on the client | 07 (shell built), 07b (rendering foundation built), 17 (auth & RBAC built), 29, 47 |
| API app (NestJS, `backend/apps/api`) | HTTP, auth, RBAC, use cases, sockets | 03-57 |
| Worker app (NestJS, `backend/apps/worker`) | BullMQ processors, cron jobs, Kafka consumers, outbox relay | 05b (built) |
| ML service (FastAPI, `ml-service/`) | Detect, track, gate, embed, match, fuse, calibrate, evidence, training, registry, shadow, monitoring | 06 (skeleton built), 33-39 (built), 38b (training pipeline built), 39b (registry & integrity built), 40-41, 40b, 51b-e |
| Sampler and pipeline workers | Stream reading, frames to Redis, Kafka pointers, idempotent consumer | 35 (sampler built), 36 (pipeline consumer built) |
| MediaMTX | RTSP pull, WebRTC WHIP/WHEP ingest, 3 paths per camera | 23-25 |
| Kafka | Frame pointers, tracks, candidates, camera events, audit events | 02 (built) |
| Redis | Cache, sessions, locks, queues, frames (TTL), stats, context, pub/sub | 02 infra (built), 05 app (built) |
| MongoDB | Source of truth, outbox, prediction history | 03 (adapter built), 03b, 05b |
| Pinecone | Face and Re-ID vectors (`active`, `trail`, `hardneg`), versioned indexes | 03 (adapter built), 34, 39b |
| Cloudinary | Reference photos, sighting images, evidence, reports | 03 (adapter built), 31 |
| MLflow and artifact store | Experiments, registry, model artifacts (tooling store) | 11b (built, internal tooling store), 39b |
| Prometheus, Grafana, OpenTelemetry | Metrics, dashboards, traces | 09 (baseline built) |

## 2. Diagram
```mermaid
flowchart LR
  CCTV[CCTV RTSP] --> MTX[MediaMTX]
  PHONE[Phone WebRTC] --> MTX
  MTX --> SAMP[Sampler]
  SAMP -->|JPEG, 10 min| REDIS[(Redis)]
  SAMP -->|pointer| K1[[frames.raw]]
  K1 --> ML[ML pipeline]
  ML --> PC[(Pinecone)]
  ML -->|scores and evidence| K2[[matches.candidate]]
  K2 --> WRK[Worker app]
  WRK --> VER[Verification module]
  VER --> MONGO[(MongoDB + outbox)]
  VER --> CLD[(Cloudinary)]
  MONGO --> REL[Outbox relay]
  REL --> Q[BullMQ and Kafka]
  API[API app] --> MONGO
  API --> WS[Sockets]
  WS --> WEB[Web]
  WEB --> API
  TRAIN[Training, gates, shadow] --> REG[(MLflow + artifacts)]
  REG --> ML
```

## 3. Backend layers
Each module has four layers. Domain (entities, value objects, events, interfaces) imports nothing. Application (one use case per action extending `BaseUseCase`) imports domain. Infrastructure (repository, Mongoose schema, object and list cache services, publisher, processor, adapters) implements interfaces. Presentation (controllers, guards) calls use cases. Writes run in a unit of work with an outbox message; the worker's relay publishes at-least-once; consumers are idempotent. Realtime events from the worker use the Redis socket emitter.

## 4. Verification architecture
ML supplies **evidence** (scores, runner-up margin, trail similarity, conflicts). The NestJS `verification` module applies the policy (AUTO_ACCEPT, NEEDS_HUMAN, DISCARD) with business state (per-case flag, switches, consent, previous sightings, readiness gate). Humans confirm or reject; confirmed crops may promote references; every decision is audited.

## 5. ML architecture
`routes -> services -> pipeline stages -> model adapters (BaseMLModel)`. Inference backends implement `IInferenceBackend` (`TorchBackend`, `OnnxBackend`, `TensorRtBackend` extending `BaseModelPredictor`) behind `EMBEDDER_BACKEND`, with `DynamicBatcher` (20 ms / 16 items) and `StageProfiler` feeding Prometheus histograms. Training: `TrainingPipeline` with injected data loader, preprocessor, feature engineer, trainer, evaluator, registry and tracker, run as a queued job in a worker. Models load only from the verified registry. New models go through gates, shadow mode and admin approval.

## 6. Frontend rendering
Server Components by default for layouts, shells and skeleton files; client islands for forms, filters, maps, sockets and charts. Every major route has `loading`, `error`, `not-found`; every parallel slot has `page`, `loading`, `error`, `default`; intercepting routes for modals. No server-side session or authenticated server fetching (decision A).

## 7. Patterns
Repository, Adapter, Factory, Strategy, Observer/events, Command, State, Chain of Responsibility, Template Method (BaseUseCase, BaseProcessor, BasePublisher, BaseModelTrainer), Pipeline, Registry, Outbox, Unit of Work.

## 8. Failure handling
| Failure | Behaviour |
|---|---|
| Crash after commit before publish | outbox row delivered by the relay |
| ML worker crash | offset not committed, reprocessed |
| Poison message | 3 retries then DLQ and alert |
| Pinecone or Cloudinary down | queue backoff; candidate saved with `evidenceStatus: pending` |
| Kafka lag | sampler drops old frames, keeps newest |
| Socket drop | client refetches on reconnect |
| Model artifact tampered | load refused, inference blocked for that model |
| No calibrated artifact or drift alert | auto-verification paused, everything goes to humans |
| Late or out-of-order sighting | re-evaluation of neighbours, one debounced update |

## 9. Deployment
Dev: Docker Compose (api, worker, ml, sampler, Redis, Kafka, MediaMTX, MLflow, Prometheus, Grafana). Staging and production: multi-stage images (`Dockerfile.web`, `Dockerfile.api`, `Dockerfile.ml`, `Dockerfile.ml.cuda`), `infra/caddy/Caddyfile` TLS reverse proxy, `infra/coturn/turnserver.conf` (`CoturnIceServerProvider` via `GET /stream/ice-servers`), `scripts/release.sh` (migrations + index scripts before service rollout), `.github/workflows/deploy-staging.yml` + `scripts/smoke.sh` + `scripts/rollback.sh`.

## 10. SLO Observability & Chaos Harness (Phase 51)
- SLO monitoring: `infra/grafana/dashboards/slo.json` and `infra/prometheus/slo-alerts.yml` track API p95 (`< 300 ms`), 5xx burn (`< 0.1%`), end-to-end alert latency (`<= 5 s`), Kafka consumer lag (`<= 500`), and BullMQ depth (`<= 100`).
- Chaos verification: `tests/chaos/scenarios.ts` (`BaseChaosScenario` Command hierarchy) and `tests/chaos/runner.ts` exercise ML, Kafka, Redis, MediaMTX, Socket, and MongoDB fault recovery; `SocketClientManager` applies 0–1500 ms jitter before triggering reconnect invalidations.

## 11. ML Monitoring & Drift Detection (Phase 51b)
- ML exports `ml_predictions_total{model_version,band}`, `ml_prediction_errors_total`, `ml_gate_rejections_total`, and `ml_prediction_latency_seconds` (`ml-service/src/inference/monitoring/metrics.py`).
- `PsiKsDriftDetector` evaluates 10-bin PSI (`> 0.2` alert) and two-sample KS against calibration baselines (`BaselineStore`).
- `ModelMetricsJob` aggregates daily metrics into `model_metrics_daily`; `RetrainingTriggerPolicy` creates `pending_admin_approval` tasks without auto-retraining and emits `verification.override.high` on high override rates.

## 12. Continuous Training & Gates (Phase 51d)
- `TrainingScheduler` & `TrainingSchedulerJob` evaluate weekly gold-label/case/drift counts and record `training_runs` (`skipped` or `pending_approval`).
- `FusionRetrainer` and `ReidFineTuner` mix original training replay data; `GpuLease` (`lock:gpu:training`) pauses training if live inference p95 exceeds `300 ms`.
- `GateRunner` checks frozen test non-regression, recent holdout improvement, ECE, and per-camera scores before registering `pending` artifacts (`register_pending_artifact`).

## 13. Shadow Mode & Blue/Green Promotion (Phase 51e)
- `ShadowRunner` evaluates candidate models alongside active inference without emitting candidates or writing vectors; `ShadowRecorder` aggregates daily `ShadowReport` documents.
- `PromotionService` gates promotion on minimum shadow days, no regression, Phase 51d gates, and admin step-up approval (`calibration`/`fusion` support optional `autoActivateCalibration`; `reid` always requires manual approval).
- `ReindexProcessor` re-embeds stored references, trail vectors, and hard negatives into `sentinel-{name}-v{version}`, verifies parity, swaps `ACTIVE_VECTOR_INDEX`, and retains `PREVIOUS_VECTOR_INDEX` for rollback.
