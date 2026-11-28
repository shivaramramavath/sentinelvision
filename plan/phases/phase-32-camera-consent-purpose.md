# Phase 32: Camera consent and purpose registry

**Part 5: Cases and privacy** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
No camera analyses people without a recorded legal basis, purpose and validity period.

## Ready when (definition of ready)
- Phases 20 and 30 done
- the site authorisations collected in Phase 10

## Architecture delta (what this phase changes in the system)
- Adds the consent module that gates AI processing per camera.

## Features delivered
- Consent records, enforcement, badges and warnings.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET/POST /cameras/:id/consent`, `PATCH /cameras/:id/consent/revoke`, `GET /internal/cameras/active`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `consent_records`. Redis `cache:consent:*`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/consent/
  domain/          entities/{consent-record.entity.ts}  value-objects/  events/  interfaces/{consent-record-repository.interface.ts}  enums/
  application/     use-cases/{create-consent.use-case.ts,renew-consent.use-case.ts,revoke-consent.use-case.ts,get-consent.use-case.ts,list-active-cameras.use-case.ts}  services/  dto/  mappers/{consent-record.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{consent-record.repository.ts}  schemas/{consent-record.schema.ts}  cache/{consent-object-cache.service,consent-list-cache.service,consent-cache.keys,consent-cache.module}.ts  messaging/{publishers/consent.publisher.ts,contracts/}  consent-queue.module.ts
  presentation/    controllers/{consent.controller.ts}  guards/  decorators/  dto/
  consent.module.ts  consent.tokens.ts
frontend/src/features/cameras/components/{consent-card,consent-form-sheet,consent-badge}.tsx
```

## Task summary (each task ends with one commit)
1. ConsentRecord schema per camera: authorisationRef, owner, purpose (missing-person search only), legalBasis, validFrom, validTo, signageConfirmed, notes; unique active record per camera.
   - Commit: `feat(consent): consent entity`
2. Consent API and UI on the camera page (create, renew, revoke) with step-up and audit entries.
   - Commit: `feat(consent): consent api and ui`
3. Enforcement: the stream provisioning and the sampler discovery list only cameras with valid consent; expired or revoked consent stops AI processing within one minute and notifies admins.
   - Commit: `feat(consent): enforcement`
4. Consent status badges on the map and camera table; a consent expiry warning 14 days ahead.
   - Commit: `feat(web): consent indicators`

## Detailed instructions (do these in order)
**Task 1: Entity**
1. Create `ConsentRecord` schema and migration; enforce one active record per camera in the service.
2. Commit.

**Task 2: API and UI**
1. Routes to create, renew and revoke (step-up and audit). Camera page Consent card with badge and form sheet. Commit.

**Task 3: Policy**
1. `IConsentPolicy` and `DefaultConsentPolicy.stateOf/isAiEligible` as pure functions; unit test dates and revocation. Commit.

**Task 4: Enforcement**
1. Stream provisioning and `GET /internal/cameras/active` call `isAiEligible`; `ConsentRevoked` and expiry events disable the AI path, publish `camera.events` offline and notify admins. Commit.

**Task 5: Indicators**
1. Add consent badges to the table and ring markers on the map; add the 14 day expiry warning. Test revoke stops processing in under a minute. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IConsentPolicy`, `IConsentRepository`. Base classes: `BaseRepository`. Implements: `DefaultConsentPolicy`.
- Injected: policy into provisioning and discovery. Polymorphism: different policies per jurisdiction. Inheritance vs composition: composition of the policy; repository inherits.
- **Layers and kit:** Consent follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: consent (authoritative legal record). Redis: cached eligibility per camera (TTL 60 s, invalidated on consent change).

## Frontend rendering and component boundaries
- Camera page Consent card: server shell plus client form. `loading` and `error` inherit from the camera segment.

## Implementation notes
- A camera is "AI-eligible" iff it has a consent record with `validFrom <= now <= validTo`, not revoked, and `signageConfirmed = true`. Compute in one function `isAiEligible(camera, consent, now)` reused by provisioning and discovery.
- Revocation emits `ConsentRevoked`; listeners disable the AI path and publish `camera.events` with `status: 'offline'` for the sampler.

## Data schema
```ts
@Schema({ timestamps: true })
export class ConsentRecord {
  @Prop({ required: true, index: true }) cameraId: string;
  @Prop({ required: true }) authorisationRef: string; @Prop({ required: true }) owner: string;
  @Prop({ default: 'missing-person-search' }) purpose: string; @Prop({ required: true }) legalBasis: string;
  @Prop({ required: true }) validFrom: Date; @Prop({ required: true }) validTo: Date;
  @Prop({ default: false }) signageConfirmed: boolean; @Prop() notes?: string; @Prop() revokedAt?: Date; @Prop() revokedBy?: string;
}
// indexes: { cameraId: 1, validTo: -1 }
```

## Types and contracts
```ts
export class CreateConsentDto { @IsMongoId() cameraId: string; @IsString() authorisationRef: string; @IsString() owner: string; @IsString() legalBasis: string; @IsDateString() validFrom: string; @IsDateString() validTo: string; @IsBoolean() signageConfirmed: boolean }
export type ConsentState = 'valid' | 'expiring' | 'expired' | 'revoked' | 'missing';
export interface IConsentPolicy { stateOf(c: ConsentRecord | null, now: Date): ConsentState; isAiEligible(c: ConsentRecord | null, now: Date): boolean }
```

## Server changes
- `consent/{consent.module,controller,service,repository,consent.policy,consent.listener}.ts`; routes `GET/POST /cameras/:id/consent`, `PATCH /cameras/:id/consent/revoke` (step-up, audited); the internal discovery endpoint filters by `isAiEligible`.

## Client changes
- `frontend/src/features/cameras/components/{consent-card,consent-form-sheet,consent-badge}.tsx`, `frontend/src/features/consent/hooks/*.ts`.

## UI specification
- Camera page "Consent" card: state badge (Valid, Expiring in N days, Expired, Revoked, Missing), authorisation reference, owner, validity range, purpose, signage checkbox; actions Renew and Revoke.
- A camera without valid consent shows a banner on its page "AI processing is off for this camera" with a link to add consent; map markers get a small ring for missing or expired consent.

## SOLID and design patterns
- Strategy (`IConsentPolicy`), Observer (listeners enforce), SRP (policy vs persistence), OCP (new legal bases or states without touching callers).

## Acceptance criteria (all must be shown with real output)
- a camera without consent never appears in the AI discovery list
- revoking consent stops processing in under a minute
- every change is audited

## Rollback
revert; cameras remain registered but not processed

## Docs to update
API, DATA_MODEL, SECURITY, COMPLIANCE (new, started), CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
build the sampler

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
