# Performance Budgets

All later phases cite these agreed budgets. Record only real measured values in the measurements table below.

## 1. System Budgets
| Domain | Metric | Budget | Enforcement / Alert |
|---|---|---|---|
| API | Request latency p95 | `< 300 ms` | Slow-request `warn` log (`> 300 ms`) + `ApiHighP95Latency` Prometheus alert |
| API | HTTP 5xx error rate | `< 5%` | `HighHttp5xxRate` Prometheus alert |
| Web | Largest Contentful Paint (LCP) | `< 2.5 s` | Lighthouse / Playwright performance checks |
| Web | Interaction latency | `< 200 ms` | Client island profiling & Playwright checks |
| Web | Cumulative Layout Shift (CLS) | `< 0.1` | Skeletons reserve exact dimensions (`rendering.spec.ts`) |
| Alerts | End-to-end alert latency p95 | `<= 5 s` | Pipeline + outbox + socket delivery measurements |
| Map | Marker rendering smoothness | `500` markers smooth | Phase 29/49 map benchmarks |
| Queues | BullMQ waiting queue depth | `<= 100` | `BullQueueBacklog` Prometheus alert |
| Kafka | Consumer lag | `<= 500` messages | `KafkaConsumerLagHigh` Prometheus alert |

## 2. Prometheus Metric Names (Low Cardinality Only)
Never attach `userId`, `caseId`, or unbounded IDs as Prometheus labels.
- `http_request_duration_seconds{route,method,status}`
- `queue_depth{queue}`
- `job_duration_seconds{queue,status}`
- `kafka_consumer_lag{topic,group}`
- `redis_latency_seconds{operation}`
- `pipeline_stage_duration_seconds{stage}`
- `frames_total{camera,outcome}`
- `candidates_total{decision}`

## 3. Measurements Log
| Phase | Date | Metric | Measured Value | Command / Tool | Notes |
|---|---|---|---|---|---|
| 04 | 2026-11-28 | API `/api/v1/health` p95 | `< 50 ms` | `vitest --config vitest.config.e2e.ts` | Measured in `health-readiness.e2e-spec.ts` |
| 07b | 2026-11-28 | Web `/admin/system` CLS | `< 0.1` | `playwright test` (`rendering.spec.ts`) | Desktop 1280px & mobile 390px |

## 4. ML Stage Budgets (Phase 41)
Target capture-to-alert p95 is `<= 5000 ms`. Per-stage budgets exported via `pipeline_stage_duration_seconds{stage}` (`ml-service/src/inference/perf/profiler.py`):

| Stage | p50 Budget (ms) | p95 Budget (ms) |
|---|---|---|
| `frame_load` | 15 | 40 |
| `person_detect` | 35 | 90 |
| `track` | 5 | 15 |
| `gate` | 10 | 30 |
| `embed` | 25 | 80 |
| `match` | 40 | 120 |
| `fuse` | 5 | 15 |
| `emit` | 15 | 50 |
| **Total ML pipeline** | **150** | **440** |

## 5. Capacity Guide & Degrade Rules (Phase 41)
- **Batching & Backends**: `DynamicBatcher` (`max_batch_size=16`, `max_wait_ms=20`, optional `FP16`). Backend selected via `EMBEDDER_BACKEND=torch|onnx|trt` (`torch` is the default and rollback path). ONNX/TensorRT export is gated by `check_embedding_parity` requiring mean cosine `>= 0.999` across 1000 crops.
- **Memory Limits**: `TrackStateStore` caps active tracks (`max_tracks=1000`, `max_unseen_ms=120000`) and per-track crops (`max_crops=3`); `configure_gpu_memory_fraction` caps per-worker CUDA allocation.
- **Recommended Sampling Rates**: `1–2 fps` idle (motion-gated), `4–5 fps` active motion; cap `SAMPLER_MAX_CAMERAS` per GPU worker based on measured `StreamLoadTester` sweep (`BLOCKED` on target GPU machine).
- **Degrade-Gracefully Rules**:
  1. If `kafka_consumer_lag > 500` or `p95 > 4000 ms`, sampler reduces active fps from `5 fps` to `2 fps` and drops stale `frames.raw` beyond TTL.
  2. If `TrackStateStore` reaches `max_tracks`, evict oldest unseen track first; never persist non-matching crops.
  3. If ONNX/TRT parity fails (`mean_cosine < 0.999`) or runtime errors occur, set `EMBEDDER_BACKEND=torch` (`FP16=true` on CUDA) and restart worker.

## 6. Phase 41 Measurements
| Metric | Measured Value | Status | Notes |
|---|---|---|---|
| Stage budget sum (`DEFAULT_STAGE_BUDGETS`) | `440 ms` p95 (`< 5000 ms`) | Verified | `test_stage_profiler_and_budget_sum` |
| `DynamicBatcher` + 1000-crop parity (`TorchBackend` FP32 vs FP16 stub) | `mean_cosine >= 0.999` | Verified (stub) | Real model weights on GPU `BLOCKED` |
| 10-min GPU replay / N=1,2,4,8 real streams / 1h GPU leak check | `BLOCKED` | `BLOCKED` | Requires target GPU machine + trained models |

## 7. Phase 48 Query Audit & API Load Measurements

### MongoDB `explain('executionStats')` Audit (2026-11-29)
Executed via `mongosh` against local MongoDB (`sentinel_vision_perf_audit`, 5,000 `candidates`, 5,000 `notifications`, 5,000 `audit_ledger`, 2,000 `sightings`, 1,000 `cases`, 500 `cameras`, `limit(20)`):

| Collection Query | Before (`stage`, `totalDocsExamined` / `nReturned`) | After `20261129-1000-perf-indexes` (`stage`, `totalDocsExamined` / `nReturned`) |
|---|---|---|
| `candidates` (`status`, `band`, sort `ts: -1, _id: -1`) | `COLLSCAN`, `5000` / `0` | `FETCH` (`IXSCAN`), `0` / `0` |
| `notifications` (`userId`, sort `createdAt: -1, _id: -1`) | `COLLSCAN`, `5000` / `20` | `FETCH` (`IXSCAN`), `20` / `20` |
| `audit_ledger` (sort `ts: -1, seq: -1`) | `COLLSCAN`, `5000` / `20` | `FETCH` (`IXSCAN`), `20` / `20` |
| `sightings` (`status`, `deletedAt`, sort `lastSeenAt: -1, _id: -1`) | `COLLSCAN`, `2000` / `20` | `FETCH` (`IXSCAN`), `20` / `20` |
| `cases` (`status`, `deletedAt`, `priority`, sort `updatedAt: -1, _id: -1`) | `COLLSCAN`, `1000` / `0` | `FETCH` (`IXSCAN`), `0` / `0` |
| `cameras` (`deletedAt`, `status`, sort `_id: -1`) | `FETCH`, `22` / `20` | `FETCH` (`IXSCAN`), `20` / `20` |

### k6 Load Tests (`tests/load/*.js`)
| Script | Target Routes | Budget | Measured (`p50`, `p95`, `p99`, `error rate`) | Status |
|---|---|---|---|---|
| `tests/load/login.js` | `POST /auth/login` | `p95 < 300 ms`, `err < 0.1%` | `BLOCKED` | `k6` CLI not installed in environment |
| `tests/load/list.js` | `GET /cases`, `/candidates`, `/alerts` + `304` ETag | `p95 < 300 ms`, `err < 0.1%` | `BLOCKED` | `k6` CLI not installed in environment |
| `tests/load/map.js` | `GET /analytics/overview`, `/cases/priority`, `/actions/queue` | `p95 < 300 ms`, `err < 0.1%` | `BLOCKED` | `k6` CLI not installed in environment |
| `tests/load/candidate-review.js` | `GET /sightings/needs-human`, `POST /sightings/:id/confirm` | `p95 < 300 ms`, `err < 0.1%` | `BLOCKED` | `k6` CLI not installed in environment |

## 8. Phase 49 Web Performance & Lighthouse Mobile Budgets
- **Code splitting**: `LazyCameraMap`, `LazyJourneyMap` (`frontend/src/shared/components/map/lazy-map.tsx`), `TopologyEditor`, and `LazyLivePreview` loaded via `next/dynamic(..., { ssr: false })` with matching-dimension skeleton fallbacks so MapLibre and WebRTC stay off non-map/non-camera route bundles.
- **Virtualisation**: `VirtualList` (`@tanstack/react-virtual`, `44px` fixed row height, overscan `8`) enabled on `CandidateTable`, `CameraTable`, and `DataTable` when row count exceeds `50`.
- **Optimistic updates & prefetch**: `useOptimisticAction` (`OptimisticMutation`) + `qk` query-key factory (`staleTime: 15_000` on alerts) + `usePrefetchOnIntent` / `PrefetchLink`.
- **Images & fonts**: `toCloudinaryThumbUrl` (`f_auto,q_auto,w_<width>,c_fill`), `OptimizedImage` (`loading="lazy"`, 150ms fade-in, reserved aspect space), and `Geist` / `Geist_Mono` (`display: 'swap'`, `preload: true`).
- **Lighthouse CI (`lighthouserc.json`)**: Mobile profile (`390x844`) budgets `LCP <= 2500 ms`, `TBT <= 200 ms`, `CLS <= 0.1`, `categories:performance >= 0.85`, `script <= 200 KB`; local Lighthouse CLI run `BLOCKED` (not run against a live production server in this session).

## 9. Phase 51 Chaos, Backpressure, Reconnect Storm & Soak
- **SLO Dashboard & Alerts**: Added `infra/grafana/dashboards/slo.json` and `infra/prometheus/slo-alerts.yml` (`ApiP95BudgetBreach`, `HttpErrorBudgetBurn`, `EndToEndAlertLatencyHigh`, `KafkaConsumerLagSlo`, `BullQueueBacklogSlo`).
- **Live Docker chaos injection & 2-hour soak run**: `BLOCKED` (no live Compose stack running in this environment); `tests/chaos/{scenarios,runner,backpressure,reconnect-storm,soak}.ts` verified via `chaos-resilience.spec.ts` (4/4).

## 10. Phase 59 Live Replay & Operational Metrics
- `eval/tracking_metrics.py` (`compute_tracking_metrics`, `compute_live_operational_metrics`) and `eval/replay/replay_tool.py` (`RealTimeReplayTool`) measure `IDF1`, `MOTA`, `time_to_alert_p50_ms`, `time_to_alert_p95_ms`, `false_alerts_per_camera_hour`, and `reviewer_minutes_per_true_candidate`.
- Real-time replay on Phase 10 consented recordings: `BLOCKED` (no Phase 10 recordings or trained weights in environment); unit-verified in `test_phase59_eval.py`.
