# Phase 30: Case entity and CRUD

**Part 5: Cases and privacy** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Missing-person cases with a validated lifecycle, managed through API and UI.

## Ready when (definition of ready)
- Phases 15, 19, 22 done

## Updated in this version (latest decisions)
- New `draft` state. A case is a draft until at least one reference photo is accepted; only then can it be activated.
- Tracking continues while the case is `active` or `found`; only `closed` stops it. Closing needs `cases:close` and step-up and records `closedBy` and `closeReason`.
- New per-case flags `autoVerify` (default on) and `allowTraining` (default off).

## Architecture delta (what this phase changes in the system)
- Adds the cases module with state machine and case number service.

## Features delivered
- Case CRUD, lifecycle with reasons, list and form UI, detail shell.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET/POST /cases`, `GET/PATCH/DELETE /cases/:id`, `PATCH /cases/:id/status`. Web: `/cases`, `/cases/new`, `/cases/[id]/(overview|references|sightings|journey|activity)`.

- API: `POST /cases/:id/activate`, `POST /cases/:id/close`, `PATCH /cases/:id/reopen`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `cases`, `counters`. Redis `cache:cases:*`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/cases/
  domain/          entities/{case.entity.ts}  value-objects/  events/  interfaces/{case-repository.interface.ts}  enums/
  application/     use-cases/{create-case.use-case.ts,update-case.use-case.ts,change-case-status.use-case.ts,activate-case.use-case.ts,close-case.use-case.ts,get-case.use-case.ts,list-cases.use-case.ts}  services/  dto/  mappers/{case.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{case.repository.ts}  schemas/{case.schema.ts}  cache/{cases-object-cache.service,cases-list-cache.service,cases-cache.keys,cases-cache.module}.ts  messaging/{publishers/cases.publisher.ts,contracts/}  cases-queue.module.ts
                   websocket/{cases.gateway,cases.socket.service,cases.socket.publisher,cases.socket.events,cases.socket.module}.ts
  presentation/    controllers/{cases.controller.ts}  guards/  decorators/  dto/
  cases.module.ts  cases.tokens.ts
  (domain/aggregates/case.aggregate.ts with the state machine; application/services/case-number.service.ts)
frontend/src/app/(dashboard)/cases/{page,new/page,[id]/layout,[id]/overview,...}  frontend/src/features/cases/components/{case-table,case-filters,case-form,case-header,case-tabs,priority-badge,status-badge}.tsx
```

## Task summary (each task ends with one commit)
1. Case schema (caseNumber like SV-2026-000123 generated atomically, personName, age, gender, heightCm, clothing, bag, distinguishingMarks, lastSeen {placeText, location, time}, reporter {name, phone, relation} as sensitive, status active|found|closed, priority normal|high|critical).
   - Commit: `feat(cases): case schema`
2. State machine (State pattern): draft to active (requires an accepted reference), active to found or closed, found to closed, closed to active (reopen with a reason). Tracking statuses are active and found. Emit CaseActivated, CaseStatusChanged and CaseClosed.
   - Commit: `feat(cases): case state machine with draft and activation`
3. ICaseRepository, CasesService (search, filters, pagination) and routes including status change and soft delete; reporter contact hidden from roles without permission.
   - Commit: `feat(cases): repository service routes`
4. Audit entries and socket case.updated.
   - Commit: `feat(cases): audit and realtime`
5. Cases list page and the case form (react-hook-form, zod, mapcn picker for last-seen location, date-time picker).
   - Commit: `feat(web): cases list and form`
6. Case detail shell with tabs Overview, References, Sightings, Journey, Activity; only Overview and Activity are real now.
   - Commit: `feat(web): case detail shell`

## Detailed instructions (do these in order)
**Task 1: Schema**
1. Create the `Case` schema, `counters` collection use and a migration with the three indexes and the text index on `personName`.
2. Mapper hides `reporter` for roles without `cases:write`. Commit.

**Task 2: State machine**
1. `CaseStateMachine` holds the transition table and `assertTransition(from,to)` throwing `CASE_INVALID_TRANSITION`.
2. `ICaseTransitionPolicy` allows another table later. Emit `CaseStatusChanged`. Commit.

**Task 3: Repository, service, routes**
1. `CaseRepository extends BaseRepository<Case>` with `search`. `CaseNumberService` uses `findOneAndUpdate` with `$inc` on a `counters` document per year to build `SV-{year}-{000000}`.
2. `CasesService` validates and orchestrates; routes as listed; every status change needs a reason. Commit.

**Task 4: Audit and realtime**
1. Record create, update, status change and views of reporter data; emit `case.updated`. Commit.

**Task 5: List and form**
1. Build the list with filter bar and cursor pagination; the form with react-hook-form and zod, mapcn location picker and date-time picker. Commit.

**Task 6: Detail shell**
1. `app/(dashboard)/cases/[id]/layout.tsx` renders the header and tabs; tabs are routes (overview, references, sightings, journey, activity). Only overview and activity are real. Commit and report.

**Additions for drafts, activation and closing**
1. Create new cases as `draft`. `POST /cases/:id/activate` checks that at least one `ReferenceImage` has `enrollmentStatus=enrolled` (or accepted by the check) and then sets `active`, emits `CaseActivated` (which starts watchlist sync).
2. `POST /cases/:id/close` requires `cases:close` and step-up; store `closedBy`, `closedAt`, `closeReason`; emit `CaseClosed` which removes vectors (active, trail, hardneg), stops processing and starts the retention clock.
3. Matching and the sampler consider a case searchable only when status is in `TRACKING_STATUSES`.
4. Never auto-close a case. The stale-case job only sends reminders.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ICaseRepository`, `ICaseTransitionPolicy`. Base classes: `BaseRepository`, `BaseService`.
- Extends: `CaseRepository extends BaseRepository<Case>`. Implements: `DefaultTransitionPolicy`. Injected: repository, state machine, counter service, audit.
- Polymorphism: alternate policies per organisation. Inheritance: repository shares CRUD; the state machine composes the policy.
- **Layers and kit:** Case follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: cases and counters (authoritative). Redis: optional cached list counts. Pinecone: none until enrollment.

## Frontend rendering and component boundaries
- Case list and detail layout are Server Component shells with client islands for filters, forms and tabs state.
- Files: `cases/loading.tsx` (table skeleton), `cases/[id]/loading.tsx` (detail skeleton), `error.tsx`, `not-found.tsx` (calls `notFound()` for an unknown id).

## Implementation notes
- Case number generation uses an atomic counter collection (`counters`, `$inc`) per year; format `SV-{year}-{000000}`.
- State machine table in code: `{ active: [found, closed], found: [closed], closed: [active] }`; every transition requires a `reason`.
- Reporter contact fields are only returned to roles with `cases:write` or higher.

## Data schema
```ts
@Schema({ timestamps: true })
export class Case {
  @Prop({ required: true, unique: true }) caseNumber: string;
  @Prop({ required: true, trim: true }) personName: string;
  @Prop({ min: 0, max: 120 }) age?: number; @Prop({ enum: ['male','female','other','unknown'] }) gender?: string; @Prop() heightCm?: number;
  @Prop() clothing?: string; @Prop() bag?: string; @Prop() distinguishingMarks?: string;
  @Prop({ type: { placeText: String, location: { type: { type: String }, coordinates: [Number] }, time: Date } }) lastSeen?: LastSeen;
  @Prop({ type: { name: String, phone: String, relation: String } }) reporter?: Reporter;
  @Prop({ enum: CaseStatus, default: CaseStatus.Active, index: true }) status: CaseStatus;
  @Prop({ enum: CasePriority, default: CasePriority.Normal, index: true }) priority: CasePriority;
  @Prop() createdBy: string; @Prop({ default: null }) deletedAt: Date | null;
}
// indexes: { caseNumber: 1 } unique; { status: 1, priority: -1, createdAt: -1 }; text index on personName
```

Additional fields: `closedBy`, `closedAt`, `closeReason`, `activatedAt`, `autoVerify` (default true), `allowTraining` (default false), `legalHold` (default false). `CaseStatus` gains `Draft = 'draft'`.

## Types and contracts
```ts
export enum CaseStatus { Active = 'active', Found = 'found', Closed = 'closed' }
export enum CasePriority { Normal = 'normal', High = 'high', Critical = 'critical' }
export class CreateCaseDto { @IsString() @Length(2, 120) personName: string; @IsOptional() @IsInt() @Min(0) @Max(120) age?: number; /* ... */ @IsEnum(CasePriority) priority: CasePriority }
export class ChangeCaseStatusDto { @IsEnum(CaseStatus) to: CaseStatus; @IsString() @Length(3, 500) reason: string }
export interface CaseDto { id: Id; caseNumber: string; personName: string; status: CaseStatus; priority: CasePriority; lastSeen?: { placeText: string; lat: number; lng: number; time: IsoDate }; reporter?: { name: string; phone: string; relation: string }; createdAt: IsoDate }
export interface ICaseTransitionPolicy { canTransition(from: CaseStatus, to: CaseStatus): boolean }
```

```ts
export class CloseCaseDto { @IsString() @Length(3, 500) reason: string }
export const TRACKING_STATUSES = [CaseStatus.Active, CaseStatus.Found] as const;  // search runs for these only
```

## Server changes
- `cases/{cases.module,controller,service,repository,case-state-machine,case-number.service,mappers}.ts`; routes `GET/POST /cases`, `GET/PATCH /cases/:id`, `PATCH /cases/:id/status`, `DELETE /cases/:id`; event `CaseStatusChanged`.

## Client changes
- `app/(dashboard)/cases/{page,new/page,[id]/page}.tsx`, `frontend/src/features/cases/components/{case-table,case-filters,case-form,case-header,case-tabs,priority-badge,status-badge}.tsx`, `frontend/src/features/case/schemas/case.schema.ts`, hooks `useCases`, `useCase`, `useChangeCaseStatus`.

## UI specification
- List: filter bar (search, status segmented, priority select), table columns (number, name, priority, status, last seen place, updated), row opens detail; mobile cards show name, number and two badges.
- Form: two-column on desktop (details left, last-seen map picker right), single column on mobile; sections Person, Last seen, Reporter (collapsed by default); sticky footer with Cancel and Save.
- Detail header: name and number, status badge, priority badge, primary action "Change status" (opens dialog with reason). Tabs underneath: Overview, References, Sightings, Journey, Activity (tab content shows empty states until their phases).
- Priority badge: outline badge, Critical has a filled black style with white text; status uses the dot plus label.

- New case wizard (client island inside a server page): Step 1 Details (saved as draft), Step 2 Reference photos with instant checks (phase 31), Step 3 Open case. The Open case button stays disabled until one photo is accepted and says why.
- Case header actions: Close case (confirm dialog with a required reason, step-up), Reopen (reason).

## SOLID and design patterns
- State (`CaseStateMachine`), Repository, Observer (status event triggers watchlist sync later), SRP (case number service), Strategy (`ICaseTransitionPolicy`).

## Acceptance criteria (all must be shown with real output)
- create, edit, transition and reopen as an investigator
- invalid transitions rejected
- case numbers unique under concurrent creation
- list p95 under 300 ms with 10k cases
- a draft case cannot be activated without an accepted reference
- closing needs cases:close and step-up
- after close no vectors remain for the case and matching stops
- found cases keep being tracked

## Rollback
revert; soft-deleted cases remain

## Docs to update
API, DATA_MODEL, SECURITY (sensitive fields), CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
add photo handling

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
