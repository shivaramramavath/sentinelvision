# Phase 51c: Learning data policy and dataset builder

**Part 8: Speed and UX quality** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Define exactly which data may be used to improve the models and build versioned, privacy-safe training datasets from it.

## Ready when (definition of ready)
- Phases 39b, 45, 51b and 54 design done
- the institution's decision on training use of case data

## New phase in this version
- This phase was added to implement the latest decisions (multi-day route, automated verification, stored sighting images, self-learning).

## Architecture delta (what this phase changes in the system)
- Adds the learning module: training permission, gold label policy, dataset builder, training data retention.

## Features delivered
- Per-case training permission, versioned datasets from human-checked labels only.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /admin/learning/summary`, `POST /admin/learning/datasets`, `PATCH /cases/:id/allow-training`. Web: `/admin/learning`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `training_datasets`; `cases.allowTraining`, `calibration_labels.source`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/learning/
  domain/          entities/{training-dataset.entity.ts}  value-objects/  events/  interfaces/{training-dataset-repository.interface.ts}  enums/
  application/     use-cases/{build-dataset.use-case.ts,set-allow-training.use-case.ts,get-learning-summary.use-case.ts}  services/  dto/  mappers/{training-dataset.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{training-dataset.repository.ts}  schemas/{training-dataset.schema.ts}  cache/{learning-object-cache.service,learning-list-cache.service,learning-cache.keys,learning-cache.module}.ts  messaging/{publishers/learning.publisher.ts,processors/{dataset-build.processor.ts},contracts/}  learning-queue.module.ts
  presentation/    controllers/{learning.controller.ts}  guards/  decorators/  dto/
  learning.module.ts  learning.tokens.ts
frontend/src/app/(dashboard)/admin/learning/  frontend/src/features/admin/components/{label-counts,dataset-table,training-permission-toggle}.tsx
```

## Task summary (each task ends with one commit)
1. Add the per-case allowTraining flag (admin default setting) with a consent reference and the withdrawal procedure.
   - Commit: `feat(learning): training permission`
2. Define the gold label policy: human_confirmed, human_rejected and spot_check results are gold; auto-verified sightings nobody checked are excluded from weight training; extend CalibrationLabel with source and quality.
   - Commit: `feat(learning): gold label policy`
3. Build the dataset builder: versioned datasets of pairs and crops from stored evidence of allowed cases, case-disjoint splits, minimum counts, manifest with hashes.
   - Commit: `feat(learning): dataset builder`
4. Add a separate retention period for training data, deletion on withdrawal, purge-job hook and audit entries.
   - Commit: `feat(learning): training data retention`
5. Prove the privacy rules: the builder reads only stored evidence, never memory-only data of passers-by; add the tests and the documentation.
   - Commit: `test(learning): privacy checks`
6. Add the admin Learning data page (label counts by source, allowed cases, dataset versions).
   - Commit: `feat(web): learning data page`

## Detailed instructions (do these in order)
**Task 1: Permission**
1. Add `allowTraining` and `trainingConsentRef` to the case with a migration; default from an admin setting (default off).
2. `PATCH /cases/:id/allow-training` needs `learning:manage` and step-up; audited. Commit.

**Task 2: Gold labels**
1. `GoldLabelPolicy.isGold(label)` returns true only for `human_confirmed`, `human_rejected`, `spot_check`.
2. Update the feedback handlers (phase 45) to write `source` and `quality`. Commit.

**Task 3: Dataset builder**
1. `DatasetBuilder` selects allowed cases, collects pairs (reference vs sighting crops, sighting vs sighting) and negatives (rejected crops), enforces minimum counts, assigns case-disjoint splits.
2. Write a manifest with SHA-256 and register `TrainingDataset`. Commit.

**Task 4: Retention**
1. Add a training data retention setting (default shorter than evidence retention is not required; set explicitly) and an `expiresAt` on datasets; the purge job deletes expired datasets and any copies of withdrawn cases. Commit.

**Task 5: Privacy tests**
1. Write a test that runs the builder against a database containing stored evidence and a Redis with memory-only keys; assert it reads only stored evidence.
2. Document the data flow in COMPLIANCE.md. Commit.

**Task 6: Admin page**
1. Build the Learning data page. Commit and report.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IGoldLabelPolicy`, `IDatasetBuilder`. Base classes: `BaseService`, `BaseRepository`, `BaseProcessor`.
- Injected: label and case repositories, storage. Polymorphism: alternate label policies.
- Inheritance vs composition: policy composed; processor inherits lifecycle.
- **Layers and kit:** Learning follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: labels, datasets, flags. Cloudinary: crops already stored as evidence (read). Redis: queue only. Pinecone: not used.

## Frontend rendering and component boundaries
- Admin page: server shell with client toggles and tables. Files: `loading.tsx`, `error.tsx`.

## Implementation notes
- Gold labels only: human-confirmed, human-rejected and spot-check results. Auto-verified sightings nobody checked are excluded from weight training and only used for calibration after correction by spot-check error rates.
- The builder reads only stored evidence of cases with `allowTraining`. It has no read path to Redis frames, track memory or Pinecone `active` of non-matches.
- Splits are by case so the same person never appears in train and evaluation.

## Data schema
`Case.allowTraining` (default false), `Case.trainingConsentRef`. `CalibrationLabel` gains `source` (human_confirmed, human_rejected, spot_check), `quality`, `caseId`.
```ts
@Schema({ timestamps: true })
export class TrainingDataset { @Prop() version: string; @Prop() manifestSha256: string; @Prop({ type: Object }) counts: Record<string, number>; @Prop() createdBy: string; @Prop() expiresAt?: Date }
```

## Types and contracts
```ts
export interface IGoldLabelPolicy { isGold(label: CalibrationLabel): boolean }
export interface IDatasetBuilder { build(opts: { minPairs: number }): Promise<TrainingDatasetDto> }
```

## Server changes
`modules/learning/{contracts,entities,repositories,cache,publishers,processors/dataset-build.processor.ts,policy/gold-label.policy.ts,services/{dataset-builder,training-permission}.service.ts,controllers}`; routes `GET /admin/learning/summary`, `POST /admin/learning/datasets`, `PATCH /cases/:id/allow-training`.

## Client changes
`app/(dashboard)/admin/learning/page.tsx`, components `label-counts`, `dataset-table`, `training-permission-toggle`.

## UI specification
Page with three cards: label counts by source, cases allowed for training (with a toggle per case that needs step-up), dataset versions with counts and expiry.

## SOLID and design patterns
- Strategy (`IGoldLabelPolicy`), Command (build dataset), Template Method (processor), SRP.

## Acceptance criteria (all must be shown with real output)
- a dataset contains only gold labels from cases that allow training
- withdrawing a case removes its data from future datasets and deletes stored training copies
- the builder has no access path to non-match data
- splits never share a case

## Rollback
turn off the training flag by default

## Docs to update
COMPLIANCE, SECURITY, DATA_MODEL, DECISIONS, API, CODEMAP, FEATURES, TESTING, PROGRESS, CHANGELOG

## Do NOT
train on auto-verified labels, or on data from cases that do not allow training

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
