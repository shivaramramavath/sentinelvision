# Phase 42: Candidates and evidence

**Part 7: Review and results** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Persist candidates from Kafka and store evidence safely.

## Ready when (definition of ready)
- Phases 19, 22, 40 done

## Updated in this version (latest decisions)
- Candidates store a camera location snapshot and the UTC time, and the optional evidence block; only the best crops are kept. Sighting creation is handled in phase 42b.

## Architecture delta (what this phase changes in the system)
- Adds candidates and evidence modules fed by Kafka.

## Features delivered
- Idempotent candidate ingestion, evidence storage with hashes and ledger entries, prediction history.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /candidates`, `GET /candidates/:id`, `GET /evidence/:id/signed-url`. Kafka: consumes `matches.candidate`, produces `candidates.emitted`. Queue: `evidence-store`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `candidates`, `evidence`. Redis `lastsighting:{caseId}`, `cache:candidates:*`. Cloudinary evidence assets.

## Folder structure (files created or changed in this phase)
```text
backend/modules/candidates/
  domain/          entities/{candidate.entity.ts}  value-objects/  events/  interfaces/{candidate-repository.interface.ts}  enums/
  application/     use-cases/{ingest-candidate.use-case.ts,get-candidate.use-case.ts,list-candidates.use-case.ts}  services/  dto/  mappers/{candidate.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{candidate.repository.ts}  schemas/{candidate.schema.ts}  cache/{candidates-object-cache.service,candidates-list-cache.service,candidates-cache.keys,candidates-cache.module}.ts  messaging/{publishers/candidates.publisher.ts,consumers/,contracts/}  candidates-queue.module.ts
                   websocket/{candidates.gateway,candidates.socket.service,candidates.socket.publisher,candidates.socket.events,candidates.socket.module}.ts
  presentation/    controllers/{candidates.controller.ts}  guards/  decorators/  dto/
  candidates.module.ts  candidates.tokens.ts

backend/modules/evidence/
  domain/          entities/{evidence.entity.ts}  value-objects/  events/  interfaces/{evidence-repository.interface.ts}  enums/
  application/     use-cases/{store-evidence.use-case.ts,get-evidence-url.use-case.ts}  services/  dto/  mappers/{evidence.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{evidence.repository.ts}  schemas/{evidence.schema.ts}  cache/{evidence-object-cache.service,evidence-list-cache.service,evidence-cache.keys,evidence-cache.module}.ts  messaging/{publishers/evidence.publisher.ts,processors/{evidence.processor.ts},contracts/}  evidence-queue.module.ts
  presentation/    controllers/{evidence.controller.ts}  guards/  decorators/  dto/
  evidence.module.ts  evidence.tokens.ts
frontend/src/features/candidates/components/{candidate-table,candidate-card,band-badge,evidence-thumb}.tsx  frontend/src/features/cases/components/sightings-tab.tsx
```

## Task summary (each task ends with one commit)
1. Nest consumer of matches.candidate behind ICandidateIngestor, idempotent via Redis SET NX, 3 retries then DLQ.
   - Commit: `feat(candidates): kafka consumer`
2. Candidate schema (caseId, trackId, cameraId, ts, scores, probability, band, modalities, status pending|awaiting_second_approval|confirmed|rejected, evidenceStatus pending|stored|failed, modelVersion, score explanation) with a unique eventId index; on persist write lastsighting:{caseId}, emit CandidateCreated and produce candidates.emitted.
   - Commit: `feat(candidates): schema and persist`
3. evidence-store job: read crops and context frames from Redis (mark failed if expired), strip metadata, SHA-256, upload as authenticated assets, create Evidence rows, ledger entry with the hash, evidenceStatus stored.
   - Commit: `feat(evidence): evidence store job`
4. GET /evidence/:id/signed-url (300 s, audited) and candidate list and detail routes with filters and pagination.
   - Commit: `feat(candidates): read routes`
5. Sightings tab on the case page listing real candidates.
   - Commit: `feat(web): sightings tab`

## Detailed instructions (do these in order)
**Task 1: Consumer**
1. `CandidateConsumer` (Nest microservice) validates the event schema, claims `SET NX evt:{eventId}`, calls `ICandidateIngestor.ingest`, retries 3 times then publishes to `matches.candidate.dlq`. Commit.

**Task 2: Schema and persist**
1. Candidate schema and migration; `CandidateIngestor` resolves case and camera, saves candidate with explanation and model version (prediction history), writes `lastsighting:{caseId}`, emits `CandidateCreated`, produces `candidates.emitted`. Commit.

**Task 3: Evidence job**
1. `EvidenceProcessor` reads crops and context frames from Redis, sanitises, hashes, uploads, creates rows, writes the ledger entry and updates `evidenceStatus`. Commit.

**Task 4: Routes**
1. Candidate list and detail, evidence signed URL (audited). Commit.

**Task 5: Sightings tab**
1. Show real candidates with thumbnails and band badges. Test duplicates and expired frames. Commit and report.

**Addition (Task 2):** copy the camera location snapshot (from `camloc:{cameraId}` or the camera) into the candidate at ingest, store only UTC, and keep only the best face crop, best body crop and one context frame. After saving, publish `CandidateCreated` so the sightings module (42b) and verification module (42c) can act.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ICandidateIngestor`, `ICandidateRepository`. Base classes: `BaseEventHandler`, `BaseRepository`, `BaseProcessor`. Extends: `CandidateEventHandler extends BaseEventHandler`; `EvidenceProcessor extends BaseProcessor`.
- Injected: repository, cache, queue, audit, publisher. Polymorphism: ingestor swappable. Inheritance: handlers and processors share their lifecycles.
- **Layers and kit:** Candidate and Evidence follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: candidates, evidence and prediction history (authoritative). Cloudinary: evidence images. Redis: idempotency, crop buffers (read), last sighting. Kafka: input and output topics.

## Frontend rendering and component boundaries
- Sightings tab: server shell, client list with TanStack Query. Files: `loading.tsx` (row skeletons), `error.tsx`.

## Implementation notes
- The consumer is idempotent: unique index on `eventId` is the safety net, Redis SET NX is the fast path.
- Evidence processing must not block persistence; persist the candidate first with `evidenceStatus: 'pending'`, then enqueue.
- Context frames: store up to 3 frames around the detection with a drawn bounding box on a copy (the original frame untouched).

## Data schema
```ts
@Schema({ timestamps: true })
export class Candidate {
  @Prop({ required: true, unique: true }) eventId: string;
  @Prop({ required: true, index: true }) caseId: string; @Prop({ required: true }) trackId: string; @Prop({ required: true, index: true }) cameraId: string;
  @Prop({ required: true, index: true }) ts: Date;
  @Prop({ type: Object }) scores: Record<string, number>; @Prop({ min: 0, max: 1 }) probability: number;
  @Prop({ enum: Band }) band: Band; @Prop({ type: [String] }) modalities: string[];
  @Prop({ enum: CandidateStatus, default: CandidateStatus.Pending, index: true }) status: CandidateStatus;
  @Prop({ enum: EvidenceStatus, default: EvidenceStatus.Pending }) evidenceStatus: EvidenceStatus;
  @Prop() modelVersion: string; @Prop({ type: Object }) explanation: Record<string, unknown>;
}
@Schema({ timestamps: true })
export class Evidence { @Prop({ index: true }) candidateId: string; @Prop() caseId: string; @Prop({ enum: ['face','body','context'] }) kind: string; @Prop() publicId: string; @Prop() sha256: string; @Prop() ledgerSeq?: number }
// indexes: Candidate { caseId: 1, ts: -1 }, { status: 1, band: -1, ts: -1 }
```

Candidate gains: `location { lat, lng }` (snapshot), `tsUtc` (corrected UTC), `evidence` (optional verification evidence from ML), `sightingId` (set when merged into a sighting).

## Types and contracts
```ts
export enum Band { Low = 'low', Medium = 'medium', High = 'high' }
export enum CandidateStatus { Pending = 'pending', AwaitingSecondApproval = 'awaiting_second_approval', Confirmed = 'confirmed', Rejected = 'rejected' }
export interface CandidateDto { id: Id; caseId: Id; caseNumber: string; cameraId: Id; cameraName: string; ts: IsoDate; band: Band; modalities: ('face'|'reid')[]; status: CandidateStatus; evidence: { id: Id; kind: string; thumbUrl?: string }[]; explanationText: string[] }
export interface ICandidateIngestor { ingest(msg: MatchesCandidateV1): Promise<void> }
export class CandidateQueryDto { @IsOptional() @IsMongoId() caseId?: string; @IsOptional() @IsEnum(Band) band?: Band; @IsOptional() @IsEnum(CandidateStatus) status?: CandidateStatus; @IsOptional() @IsString() cursor?: string; @IsOptional() @Max(100) limit?: number }
```

## Server changes
- `candidates/{candidates.module,consumer,ingestor,service,repository,controller,mapper}.ts`, `evidence/{evidence.module,service,processor,controller}.ts`; routes `GET /candidates`, `GET /candidates/:id`, `GET /evidence/:id/signed-url`.

## Client changes
- `frontend/src/features/cases/components/sightings-tab.tsx`, `frontend/src/features/candidates/components/{candidate-table,candidate-card,band-badge,evidence-thumb}.tsx`, hooks `useCandidates`, `useCandidate`.

## UI specification
- Sightings tab: reverse-chronological list; each row has a 56px square crop, camera name, time (absolute and relative), band badge ("High", "Medium", "Low" as outline pills with a dot and text), status chip, and a "Review" link. Skeleton rows while loading; empty state "No sightings yet".
- `explanationText` shown as 1-3 short lines ("Face matched on a frontal view", "Body appearance only") in the detail view.

## SOLID and design patterns
- Strategy/Adapter (`ICandidateIngestor` behind a Kafka consumer), Repository, Observer (CandidateCreated), Template Method (processor), SRP (candidates vs evidence modules).

## Acceptance criteria (all must be shown with real output)
- a real sighting persists once even if the message is duplicated
- expired frames mark evidence failed without a crash
- stored hash verifies
- candidate list p95 under 300 ms

## Rollback
pause the consumer; Kafka retains messages

## Docs to update
API, DATA_MODEL, EVENTS, DATA_FLOW, SECURITY, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
send notifications

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
