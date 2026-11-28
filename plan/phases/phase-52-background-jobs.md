# Phase 52: Background jobs and cron

**Part 9: Operations and compliance** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
All scheduled and write-behind work runs once, reliably, and visibly.

## Ready when (definition of ready)
- Phases 05, 19, 27, 45 done

## Updated in this version (latest decisions)
- Adds spot-check sampling support, reminder and escalation jobs for unanswered needs-human items and long-open case reminders (never auto-close).

## Architecture delta (what this phase changes in the system)
- Adds the jobs framework and all scheduled jobs.

## Features delivered
- db-flush, audit verify, expiry, reconcile, stats integrity, recalibration export, jobs panel.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /admin/jobs`, `POST /admin/jobs/:name/run`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `jobstatus:{name}`, `buf:*`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/jobs/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{list-jobs.use-case.ts,run-job.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{jobs-object-cache.service,jobs-list-cache.service,jobs-cache.keys,jobs-cache.module}.ts  messaging/{publishers/jobs.publisher.ts,contracts/}  jobs-queue.module.ts
  presentation/    controllers/{jobs.controller.ts}  guards/  decorators/  dto/
  jobs.module.ts  jobs.tokens.ts
  (job implementations live in backend/apps/worker/src/jobs/*.job.ts)
frontend/src/features/admin/components/jobs-panel.tsx
```

## Task summary (each task ends with one commit)
1. ScheduledJob interface, JobRegistry and a wrapper using a Redis lock per job, logging duration and outcome and storing last-run status; POST /admin/jobs/:name/run (super_admin, audited).
   - Commit: `feat(jobs): framework locking and trigger`
2. db-flush every minute draining write-behind buffers (lastHeartbeatAt, counters, last-seen) with idempotent bulk updates; confirm nothing important uses this path.
   - Commit: `feat(jobs): write-behind flush`
3. Hourly audit verify, device and token expiry, needs-human reminder and escalation job, daily reminders for long-open cases (never auto-closed).
   - Commit: `feat(jobs): audit verify expiry reminders and escalation`
4. Daily Mongo and Pinecone reconcile: delete orphan vectors, re-enqueue enrollment for missing vectors, report counts.
   - Commit: `feat(jobs): reconcile`
5. Daily camera-stats integrity check and rebuild; weekly recalibration export that creates a pending fusion artifact needing admin activation (no silent model swaps).
   - Commit: `feat(jobs): stats rebuild and recalibration`
6. Admin panel listing each job with schedule, last run, duration and status.
   - Commit: `feat(web): jobs panel`

## Detailed instructions (do these in order)
**Task 1: Framework**
1. `BaseScheduledJob` (abstract `run`) wraps lock acquisition, timing, structured result and `jobstatus:{name}`. `JobRegistry` collects jobs by DI multi-token.
2. `POST /admin/jobs/:name/run` (super_admin, audited). Commit.

**Task 2: db-flush**
1. `DbFlushJob` drains each buffer with `RENAME` to a processing key and `bulkWrite` with `$max` or `$set`; verify crash safety by killing mid-drain. Commit.

**Task 3: Verify, expiry, stale cases**
1. Hourly audit verify alerts on failure; hourly device and publish-token expiry; daily stale case flagging. Commit.

**Task 4: Reconcile**
1. Daily job compares Mongo references with Pinecone ids; delete orphans, enqueue missing enrollments, report counts. Commit.

**Task 5: Stats and recalibration**
1. Daily integrity check of camera stats; weekly export of labels that creates a pending fusion artifact task needing admin approval. Commit.

**Task 6: Panel**
1. Jobs panel showing schedule, last run, duration, status, Run now. Test with two API instances. Commit and report.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ScheduledJob`. Base classes: `BaseScheduledJob`. Extends: each job. Abstract: `run`. Overridden: `run`.
- Injected: lock, buffer, repositories. Polymorphism: runner executes any job.
- Inheritance: jobs share an identical lock and status lifecycle.
- **Layers and kit:** Job status follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
Redis: locks, buffers, job status. MongoDB: flushed values and results. Pinecone: reconcile reads and deletes.

## Frontend rendering and component boundaries
- Jobs panel: server shell, client table with Run now. Files: `loading.tsx`, `error.tsx`.

## Implementation notes
- Every job: unique name, cron expression from config, lock TTL longer than expected runtime, structured result `{ ok, durationMs, processed, errors }` saved at `jobstatus:{name}`.
- `db-flush` must be idempotent and use `bulkWrite` with `$max`/`$set`; never lose a heartbeat update on crash (drain atomically with `RENAME` to a processing key).

## Data schema
Redis: `jobstatus:{name}` JSON; `buf:*` processing keys. Mongo `model_versions` extended with `status: 'pending' | 'active' | 'retired'`.

## Types and contracts
```ts
export interface ScheduledJob { readonly name: string; readonly cron: string; run(ctx: JobContext): Promise<JobResult> }
export interface JobResult { ok: boolean; processed: number; errors: number; durationMs: number; note?: string }
export interface JobStatusDto { name: string; cron: string; lastRunAt?: IsoDate; lastResult?: JobResult; nextRunAt?: IsoDate }
```

## Server changes
- `jobs/{jobs.module,job.registry,job.runner,jobs.controller}.ts`, jobs in `jobs/impl/*.job.ts` (`db-flush`, `audit-verify`, `device-expiry`, `stale-cases`, `reconcile`, `stats-integrity`, `recalibration-export`); routes `GET /admin/jobs`, `POST /admin/jobs/:name/run`.

## Client changes
- `frontend/src/features/admin/components/jobs-panel.tsx`, hook `useJobs`.

## UI specification
- Jobs panel table: name, schedule (human text "every minute"), last run, duration, status dot, and a Run now button (confirm, step-up for destructive jobs). Failures show the error count and a link to logs.

## SOLID and design patterns
- Strategy/Command (each job a class implementing `ScheduledJob`), Registry (`JobRegistry`), Template Method (runner wraps lock, timing and status), OCP (add a job by registering it).

## Acceptance criteria (all must be shown with real output)
- each job runs once on demand with logs
- two API instances never run the same job twice
- flush after a heartbeat burst updates Mongo correctly
- reconcile repairs a deliberately deleted vector
- an unanswered needs-human item triggers a reminder then escalation on schedule
- a long-open case only sends a reminder

## Rollback
disable jobs individually through config

## Docs to update
EVENTS (cron table), RUNBOOK, API, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
purge data (Phase 54)

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
