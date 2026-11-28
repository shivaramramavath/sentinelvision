# Phase 53: Evidence, reports and admin

**Part 9: Operations and compliance** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Evidence integrity checks, case reports and admin tools.

## Ready when (definition of ready)
- Phases 42, 45, 52 done

## Updated in this version (latest decisions)
- Admin settings now include verification (global switch, thresholds, spot-check rate, segment gap, dwell merge window, override limit), site time zone and the default for training permission, plus a readiness view that explains why auto-verification is paused.

## Architecture delta (what this phase changes in the system)
- Completes evidence, reports, thresholds admin, users and audit UI, models and settings.

## Features delivered
- Hash verification, case reports, threshold editor, model activation, system settings.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /evidence/:id/verify`, `POST /reports/case/:id`, `GET /reports/:id`, `GET/PATCH /admin/thresholds`, `GET/PATCH /admin/settings`. Web: `/evidence`, `/admin/{users,audit,thresholds,models,settings}`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `reports`, `system_settings`. Cloudinary report PDFs.

## Folder structure (files created or changed in this phase)
```text
backend/modules/reports/
  domain/          entities/{report.entity.ts}  value-objects/  events/  interfaces/{report-repository.interface.ts}  enums/
  application/     use-cases/{request-report.use-case.ts,get-report.use-case.ts}  services/  dto/  mappers/{report.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{report.repository.ts}  schemas/{report.schema.ts}  cache/{reports-object-cache.service,reports-list-cache.service,reports-cache.keys,reports-cache.module}.ts  messaging/{publishers/reports.publisher.ts,processors/{report.processor.ts},contracts/}  reports-queue.module.ts
  presentation/    controllers/{reports.controller.ts}  guards/  decorators/  dto/
  reports.module.ts  reports.tokens.ts

backend/modules/settings/
  domain/          entities/{system-setting.entity.ts}  value-objects/  events/  interfaces/{system-setting-repository.interface.ts}  enums/
  application/     use-cases/{get-setting.use-case.ts,update-setting.use-case.ts}  services/  dto/  mappers/{system-setting.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{system-setting.repository.ts}  schemas/{system-setting.schema.ts}  cache/{settings-object-cache.service,settings-list-cache.service,settings-cache.keys,settings-cache.module}.ts  messaging/{publishers/settings.publisher.ts,contracts/}  settings-queue.module.ts
  presentation/    controllers/{settings.controller.ts}  guards/  decorators/  dto/
  settings.module.ts  settings.tokens.ts
frontend/src/app/(dashboard)/{evidence,admin/*}/  components/{evidence,admin}/*
```

## Task summary (each task ends with one commit)
1. /evidence browser with filters and detail drawer; POST /evidence/:id/verify re-downloads the asset and compares the SHA-256 with the stored hash and the ledger entry, with an audit entry.
   - Commit: `feat(evidence): browser and hash verification`
2. Case report: POST /reports/case/:id queues report-pdf (details, reference thumbnails, sightings timeline, journey, review decisions, evidence hashes, audit excerpt with chain verification); stored as an authenticated asset with a signed URL; reports UI.
   - Commit: `feat(reports): case report`
3. ThresholdProfile CRUD (default, site, camera group) with validation (low < medium < high, Re-ID-only stricter), step-up required, audit entries and cache invalidation so ML picks changes up.
   - Commit: `feat(admin): threshold profiles`
4. Admin users page (role and status with step-up), audit viewer with Verify chain button.
   - Commit: `feat(web): admin users and audit`
5. Models page: list models and versions, active calibration artifact with ECE, pending artifacts with an Activate action (step-up and audit).
   - Commit: `feat(admin): models and activation`
6. Typed system settings with validation and audit: retention, email policy, throttles, verification settings (global switch, spot-check rate, segment gap, dwell merge window, override limit), site time zone and default training permission; a readiness panel.
   - Commit: `feat(admin): settings and verification readiness`

## Detailed instructions (do these in order)
**Task 1: Evidence browser and verify**
1. Build the page and drawer; `EvidenceVerifyService` downloads, hashes and compares with stored and ledger hashes; result recorded in the audit ledger. Commit.

**Task 2: Reports**
1. `ReportProcessor extends BaseProcessor` renders the PDF through `IReportBuilder`, stores it, signs the URL; UI lists reports with status. Commit.

**Task 3: Thresholds**
1. CRUD with validation, step-up, audit, cache invalidation and `thresholds:changed` pub/sub; editor UI with sliders and diff dialog. Commit.

**Task 4: Users and audit UI**
1. Users table with step-up actions; audit viewer with chain verification button. Commit.

**Task 5: Models page**
1. Use the Phase 39b registry for list, activate and rollback; show ECE and dataset hash. Commit.

**Task 6: Settings**
1. Typed settings with validation and audit. Commit and report.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IReportBuilder`, `ISettingsService`. Base classes: `BaseProcessor`, `BaseService`. Implements: `PdfReportBuilder`.
- Injected: storage, audit, thresholds service. Polymorphism: other report formats via another builder.
- **Layers and kit:** Report and Setting follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: reports, settings, thresholds, model versions. Cloudinary: PDFs. Redis: caches and pub/sub.

## Frontend rendering and component boundaries
- Admin pages are server shells with client forms and charts. Files per page: `loading.tsx`, `error.tsx`; evidence drawer is an intercepting modal.

## Implementation notes
- Evidence verify: download asset bytes through the storage adapter, recompute SHA-256, compare with `Evidence.sha256` and with the ledger entry payload. Result is stored in an audit entry only (no mutation of evidence).
- Thresholds: validate `0 < low < medium < high <= 1` and `reidOnly.x >= normal.x` for each band; publish `thresholds:changed` to refresh ML caches.
- Report generation runs in the `report-pdf` queue; store the PDF as an authenticated asset and a `Report` row.

## Data schema
```ts
@Schema({ timestamps: true })
export class Report { @Prop({ index: true }) caseId: string; @Prop({ enum: ['queued','ready','failed'], default: 'queued' }) status: string; @Prop() publicId?: string; @Prop() sha256?: string; @Prop() requestedBy: string }
@Schema({ timestamps: true })
export class SystemSetting { @Prop({ unique: true }) key: string; @Prop({ type: Object }) value: unknown; @Prop() updatedBy: string }
```
`ModelVersion` gains `activatedBy`, `activatedAt`.

## Types and contracts
```ts
export interface VerifyEvidenceResult { evidenceId: Id; match: boolean; storedHash: string; computedHash: string; ledgerMatch: boolean; checkedAt: IsoDate }
export class UpsertThresholdDto { @IsEnum(['default','site','camera_group']) scope: string; @ValidateNested() bands: BandsDto; @ValidateNested() reidOnlyBands: BandsDto }
export interface IReportBuilder { build(caseId: Id): Promise<Buffer> }
export interface RetentionSettings { candidatesDays: number; evidenceDays: number; notificationsDays: number; closedCaseAssetsDays: number }
```

## Server changes
- `evidence/evidence-verify.service.ts`, `reports/{reports.module,controller,service,report.processor,pdf-report.builder}.ts`, `thresholds/` CRUD with validators, `models/models.controller.ts` (list, activate with step-up), `settings/settings.service.ts` with typed getters.

## Client changes
- `app/(dashboard)/evidence/page.tsx`, `app/(dashboard)/admin/{users,audit,thresholds,models,settings}/page.tsx`, components `evidence-table`, `evidence-drawer`, `verify-button`, `report-list`, `threshold-editor`, `audit-table`, `chain-verify-card`, `model-card`, `settings-form`.

## UI specification
- Evidence page: filter bar (case, camera, date, kind), grid of thumbnails with hash prefix and status; drawer shows full image, metadata, full SHA-256 with copy, and a "Verify integrity" button that returns a clear result card (green "Match" or red "Mismatch" with both hashes).
- Reports: "Generate report" button on the case page; list rows show status (Queued with progress bar, Ready with Download, Failed with Retry).
- Threshold editor: three sliders (Low, Medium, High) on a 0-1 track with numeric inputs, a second row for "Body-only"; live preview text "Candidates at or above 0.62 are shown as Medium"; Save requires step-up and shows a diff summary dialog.
- Audit viewer: filters, table with type, actor, subject, time; "Verify chain" button shows "Verified N entries" or the first bad sequence number.
- Models page: cards for each artifact (version, ECE, created, status chip) with Activate (confirm dialog, step-up) for pending ones.
- Users page: table with role select and status toggle; both prompt step-up.

- Verification card: global switch, thresholds read from the active artifact (not editable beyond limits), spot-check rate slider (0-50%), segment gap hours, readiness checklist with green or red lines and the pause reason.

## SOLID and design patterns
- Strategy (`IReportBuilder`, threshold validators), Command (activate model, change role), Adapter (PDF engine), Observer (threshold change event refreshes caches), SRP.

## Acceptance criteria (all must be shown with real output)
- a corrupted stored asset fails hash verification
- a generated report matches database contents
- a threshold change alters the band of the next real candidate
- non-admins cannot reach admin pages or APIs

## Rollback
revert; previously active artifact and thresholds stay

## Docs to update
API, SECURITY, DATA_MODEL, CODEMAP, FEATURES, RUNBOOK, PROGRESS, CHANGELOG, TESTING

## Do NOT
allow silent model changes

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
