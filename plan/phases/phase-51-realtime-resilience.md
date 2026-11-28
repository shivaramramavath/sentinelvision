# Phase 51: Realtime resilience and chaos tests

**Part 8: Speed and UX quality** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Prove the system degrades gracefully and recovers on its own.

## Ready when (definition of ready)
- Phases 41, 43, 47 done
- observability from Phase 09

## Architecture delta (what this phase changes in the system)
- Adds chaos and soak testing and SLO dashboards.

## Features delivered
- Proven recovery from component failures.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None.

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
tests/chaos/{scenarios,runner}.ts  infra/grafana/dashboards/slo.json  infra/prometheus/slo-alerts.yml
```

## Task summary (each task ends with one commit)
1. Chaos scripts: kill the ML worker, pause Kafka, restart Redis, stop MediaMTX, drop sockets, delay Mongo; each with expected behaviour written first.
   - Commit: `test(chaos): failure scenarios`
2. Backpressure verification: sampler drops old frames, queues stay bounded, DLQ receives poison messages, no memory growth.
   - Commit: `test(chaos): backpressure`
3. Reconnection storm test: hundreds of socket clients reconnect at once; confirm refetch without overloading the API.
   - Commit: `test(chaos): reconnect storm`
4. Two-hour soak test with live streams; track memory, lag, queue depth and error rate.
   - Commit: `test(chaos): soak test`
5. Fix findings, add SLO dashboards and alerts (alert latency, lag, queue depth, error rate).
   - Commit: `fix: resilience findings and slo alerts`

## Detailed instructions (do these in order)
**Task 1: Scenarios**
1. Write each chaos scenario (kill ML, pause Kafka, restart Redis, stop MediaMTX, drop sockets, delay Mongo) with its expected effect and recovery time before running. Commit.

**Task 2: Backpressure**
1. Run each scenario with live streams and confirm drops, bounded queues, DLQ behaviour. Commit.

**Task 3: Reconnect storm**
1. Reconnect hundreds of sockets at once and verify jittered backoff protects the API. Commit.

**Task 4: Soak**
1. Run 2 hours; chart memory, lag, queue depth, errors. Commit.

**Task 5: Fixes and SLOs**
1. Fix findings; add SLO dashboards and alerts. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ChaosScenario`. Base classes: `BaseChaosScenario` (inject, wait, assert, recover). Extends: each scenario.
- Polymorphism: the runner executes any scenario.

## Database responsibility (which store and why)
None; observes Redis, Kafka, Mongo.

## Implementation notes
- Write the expected behaviour for each failure before running it (hypothesis table: failure, expected user impact, expected recovery time). Record actual results next to it.
- Use real components; inject faults with `docker pause`, `docker stop`, `tc` or toxiproxy.

## Data schema
None.

## Types and contracts
```ts
export interface ChaosScenario { id: string; description: string; inject(): Promise<void>; expect: { userImpact: string; recoverWithinSec: number }; recover(): Promise<void> }
```

## Server changes
- `tests/chaos/{scenarios,runner}.ts`, Grafana SLO dashboards, alert rules; fixes land in the affected modules.

## Client changes
- Fixes for reconnect storms (jittered backoff in `frontend/src/infrastructure/websocket/client/socket.client.ts`), stale-data banners when sockets are down.

## UI specification
- "Live updates paused" banner (see Phase 22) verified under chaos; degraded-mode indicator on the dashboard when ML or Kafka is unhealthy (admin only): a small chip "Pipeline degraded" linking to the health page.

## SOLID and design patterns
- Command (each scenario as an executable object), Observer (alerts), SRP, OCP.

## Acceptance criteria (all must be shown with real output)
- every scenario recovers without manual repair
- alert latency stays at or under its budget after recovery
- soak run shows flat memory and bounded lag

## Rollback
revert fixes individually

## Docs to update
RUNBOOK (recovery steps), PERFORMANCE, TESTING, ARCHITECTURE, PROGRESS, CHANGELOG

## Do NOT
skip scenarios that fail

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
