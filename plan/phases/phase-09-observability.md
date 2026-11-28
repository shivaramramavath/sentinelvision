# Phase 09: Observability baseline

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
See latency, errors, queues and lag from the start, with agreed performance budgets.

## Ready when (definition of ready)
- Phases 04, 05, 06 done

## Architecture delta (what this phase changes in the system)
- Adds tracing, metrics, dashboards and the performance budget document.

## Features delivered
- Trace ids across web, API, ML and Kafka headers; Prometheus metrics; Grafana dashboards; slow request logs; alert rules.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API and ML: `GET /metrics` (internal network only).

## Entities and data (Mongo, Redis, Pinecone, files)
- Prometheus time series (not Mongo).

## Folder structure (files created or changed in this phase)
```text
backend/libs/common/observability/{tracing,metrics,request-context}.ts
ml-service/src/core/{tracing,metrics}.py
infra/prometheus/prometheus.yml  infra/prometheus/alerts.yml  infra/grafana/{datasources,dashboards}/
docs/PERFORMANCE.md
```

## Task summary (each task ends with one commit)
1. Trace propagation. Carry x-request-id and W3C traceparent web -> API -> ML and inside Kafka message headers.
   - Commit: `feat(obs): trace propagation`
2. OpenTelemetry in NestJS and FastAPI exporting to a local collector.
   - Commit: `feat(obs): opentelemetry`
3. Prometheus metrics endpoints: HTTP latency histograms, queue depth, job duration, Kafka consumer lag, Redis latency, and custom counters (frames, candidates).
   - Commit: `feat(obs): metrics endpoints`
4. Compose adds Prometheus and Grafana with dashboards and datasource provisioned from files in infra/.
   - Commit: `chore(infra): prometheus and grafana`
5. Slow request logging (over 300 ms), error tracking hook, alert rules for API p95 over 300 ms, queue depth, consumer lag.
   - Commit: `feat(obs): slow logs and alert rules`
6. docs/PERFORMANCE.md with budgets: API p95 under 300 ms, web LCP under 2.5 s and interaction under 200 ms, alert latency p95 at most 5 s, map smooth with 500 markers, bounded queue depth and lag.
   - Commit: `docs: performance budgets`

## Detailed instructions (do these in order)
**Task 1: Trace propagation**
1. Create `RequestContext` (AsyncLocalStorage) holding `requestId`, `traceId`, `userId`. Axios in the web app sends `x-request-id` per request.
2. API forwards `x-request-id` and `traceparent` to ML calls and writes them into Kafka headers; ML logs them. Verify one id across web, API, ML. Commit.

**Task 2: OpenTelemetry**
1. Install the Node SDK with HTTP, Express/Nest and Mongo instrumentation and the Python SDK with FastAPI instrumentation; export OTLP to a local collector container.
2. Verify a trace spanning web request, API handler and ML call. Commit.

**Task 3: Metrics**
1. Add Prometheus clients (`prom-client`, `prometheus-client`) and `/metrics` endpoints reachable only from the internal network.
2. Implement the metric names in the phase notes; avoid high-cardinality labels. Commit.

**Task 4: Prometheus and Grafana**
1. Add both to compose; provision the Prometheus scrape config and Grafana datasource and dashboards from files in `infra/`.
2. Verify dashboards show real data. Commit.

**Task 5: Slow logs and alerts**
1. Log any request over 300 ms at warn with route and duration. Add alert rules for p95 latency, queue depth, consumer lag and 5xx rate. Commit.

**Task 6: Budgets doc**
1. Write `docs/PERFORMANCE.md` containing the budgets from the global rules and a table where each phase records measurements. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IMetricsRegistry`, `ITracer`. Base classes: none. Implements: Prometheus and OpenTelemetry adapters. Injected: registry into interceptors.
- Polymorphism: a different metrics backend can replace Prometheus. Inheritance vs composition: composition; interceptors wrap, they do not inherit.

## Database responsibility (which store and why)
No application data. Metrics live in Prometheus (time series), not Mongo, because they are operational and high volume.

## Implementation notes
- Metric names: `http_request_duration_seconds{route,method,status}`, `queue_depth{queue}`, `kafka_consumer_lag{topic,group}`, `pipeline_stage_duration_seconds{stage}`, `frames_total{camera,outcome}`. Never label by user id or case id (cardinality).
- Trace propagation inside Kafka: put `traceparent` and `x-request-id` in message headers.

## Data schema
Alert rules (Prometheus) expressed as config; no database.

## Types and contracts
```ts
export interface RequestContext { requestId: string; traceId: string; userId?: string }
```

## Server changes
- `common/observability/{tracing,metrics,request-context}.ts` (AsyncLocalStorage context), `/metrics` endpoints (internal network only), `infra/prometheus/*.yml`, `infra/grafana/dashboards/*.json`.

## Client changes
- Web forwards `x-request-id` on every request; the error UI shows the id.

## UI specification
Error toast and error pages show "Reference: {requestId}" in 12px muted text with a copy button.

## SOLID and design patterns
- Decorator/Interceptor for metrics, SRP (metrics, tracing, logging separate), OCP (new metric registers itself).

## Acceptance criteria (all must be shown with real output)
- one request shows the same trace id in web, API and ML logs
- Grafana dashboards show live data
- PERFORMANCE.md exists and later phases cite it

## Rollback
remove the compose services; app code unaffected

## Docs to update
PERFORMANCE (new), RUNBOOK, ARCHITECTURE, ENVIRONMENT, CODEMAP, PROGRESS, CHANGELOG, TESTING

## Do NOT
add business metrics for features that do not exist

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
