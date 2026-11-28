# Phase 54: Retention and data-protection workflows

**Part 9: Operations and compliance** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Data is kept only as long as needed, and people's rights can be honoured.

## Ready when (definition of ready)
- Phases 32 and 53 done

## Updated in this version (latest decisions)
- Retention now covers sightings, sighting images, trail vectors, hard negatives and training data; closing a case deletes vectors and starts the retention clock.

## Architecture delta (what this phase changes in the system)
- Adds the compliance module: retention, consent expiry, data requests, legal hold.

## Features delivered
- Retention purge with ledger entries, data-subject workflow, access review.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET/POST /admin/data-requests`, `PATCH /admin/data-requests/:id`, `PATCH /cases/:id/legal-hold`. Web: `/admin/compliance`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `data_requests`; `cases.legalHold`, `closedAt`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/compliance/
  domain/          entities/{data-request.entity.ts}  value-objects/  events/  interfaces/{data-request-repository.interface.ts}  enums/
  application/     use-cases/{create-data-request.use-case.ts,update-data-request.use-case.ts,set-legal-hold.use-case.ts,run-retention.use-case.ts}  services/  dto/  mappers/{data-request.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{data-request.repository.ts}  schemas/{data-request.schema.ts}  cache/{compliance-object-cache.service,compliance-list-cache.service,compliance-cache.keys,compliance-cache.module}.ts  messaging/{publishers/compliance.publisher.ts,contracts/}  compliance-queue.module.ts
  presentation/    controllers/{compliance.controller.ts}  guards/  decorators/  dto/
  compliance.module.ts  compliance.tokens.ts
frontend/src/app/(dashboard)/admin/compliance/  frontend/src/features/admin/components/{retention-form,data-request-table,access-review-card,legal-hold-toggle}.tsx  docs/COMPLIANCE.md
```

## Task summary (each task ends with one commit)
1. Retention purge: per data class (candidates, sightings and images, evidence, notifications, closed-case assets, reports, training data); purge deletes vectors (active, trail, hardneg), media, rows in a safe order, skips legal hold and writes a ledger entry per batch.
   - Commit: `feat(compliance): retention purge for sightings and training data`
2. Consent expiry enforcement job and a monthly access-review report (who accessed what).
   - Commit: `feat(compliance): consent expiry and access review`
3. Data-subject workflow: a documented, audited process to find and export or erase data held about a person on the watchlist, except where a legal hold applies.
   - Commit: `feat(compliance): data subject workflow`
4. docs/COMPLIANCE.md: DPDP Act 2023 and GDPR mapping (purpose limitation, minimisation, retention, rights, security), a DPIA template filled with this system's facts, a privacy notice text and a camera signage checklist. This is a working template, to be reviewed by the institution's legal or data-protection officer.
   - Commit: `docs: compliance pack`

## Detailed instructions (do these in order)
**Task 1: Retention purge**
1. `IRetentionPolicy` and `ConfigRetentionPolicy` read settings; `PurgeJob` deletes in order (vectors, media, evidence, candidates, references) per case, skipping `legalHold`, and writes a ledger entry with counts. Commit.

**Task 2: Consent expiry and access review**
1. Daily consent expiry enforcement; monthly access-review report from the audit ledger. Commit.

**Task 3: Data-subject workflow**
1. `DataRequest` entity, endpoints and admin UI; steps for finding data by case or reference and exporting or erasing it with audit entries. Commit.

**Task 4: Compliance pack**
1. Write COMPLIANCE.md mapping DPDP and GDPR principles to features and a DPIA template with this system's facts; mark it for legal review. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IRetentionPolicy`. Base classes: `BaseScheduledJob`. Implements: `ConfigRetentionPolicy`.
- Polymorphism: per-jurisdiction policies. Inheritance: jobs share lifecycle.
- **Layers and kit:** DataRequest follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: policies, requests, ledger entries. Pinecone and Cloudinary: deletions. Redis: locks.

## Frontend rendering and component boundaries
- Compliance admin page: server shell with client forms; `loading.tsx`, `error.tsx`.

## Implementation notes
- Purge order for a closed case: vectors, Cloudinary assets, Evidence rows, Candidates, References, then case media; keep the case record and ledger entries (the ledger is never purged). Each batch writes a ledger entry with counts and a hash of the id list.
- Legal hold: `Case.legalHold: boolean`; purge jobs skip held cases.
- The data-subject workflow is a documented procedure plus two admin endpoints; log every step.

## Data schema
`Case` gains `legalHold: boolean (default false)`, `closedAt?: Date`. New `DataRequest` collection:
```ts
@Schema({ timestamps: true })
export class DataRequest { @Prop({ enum: ['access','erasure'] }) type: string; @Prop() subjectRef: string; @Prop({ enum: ['open','in_progress','done','rejected'], default: 'open' }) status: string; @Prop() handledBy?: string; @Prop() notes?: string }
```

## Types and contracts
```ts
export interface IRetentionPolicy { cutoffFor(dataClass: DataClass, now: Date): Date }
export enum DataClass { Candidates = 'candidates', Evidence = 'evidence', Notifications = 'notifications', CaseAssets = 'case_assets', Reports = 'reports' }
export interface PurgeResult { dataClass: DataClass; deleted: number; skippedHeld: number; ledgerSeq: number }
```

## Server changes
- `compliance/{compliance.module,retention.service,purge.job,consent-expiry.job,access-review.job,data-requests.controller}.ts`; routes `GET/POST /admin/data-requests`, `PATCH /admin/data-requests/:id`, `PATCH /cases/:id/legal-hold` (step-up).

## Client changes
- `app/(dashboard)/admin/compliance/page.tsx`, components `retention-form`, `data-request-table`, `access-review-card`, `legal-hold-toggle`.

## UI specification
- Compliance page sections: Retention (number inputs per data class with unit "days" and a summary "Items older than 30 days are deleted nightly"), Data requests (table, status chips, detail sheet with step list and notes), Access review (monthly report download).
- Legal hold toggle on the case page with a warning dialog; a lock icon on held cases in lists.

## SOLID and design patterns
- Strategy (`IRetentionPolicy`), Command (purge batches), Observer (ledger entries), SRP (one job per concern).

## Acceptance criteria (all must be shown with real output)
- purge removes exactly the expired data and nothing under hold
- an erasure request is completed and fully logged
- the compliance pack matches what the code actually does
- after the retention period a closed case's sightings, images, trail vectors and hard negatives are gone and a ledger entry exists
- a legal hold keeps everything

## Rollback
disable purge through config; nothing is deleted without the job

## Docs to update
COMPLIANCE, SECURITY, EVENTS, DATA_MODEL, RUNBOOK, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
claim legal compliance without review by a qualified person

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
