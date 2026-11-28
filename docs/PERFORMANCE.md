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
