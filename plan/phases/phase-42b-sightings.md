# Phase 42b: Sightings, dwell merging and stored images

**Part 7: Review and results** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Every candidate that matters becomes a sighting with UTC time, a camera location snapshot, merged dwell time and stored images that can be compared later.

## Ready when (definition of ready)
- Phases 15, 30, 40b and 42 done

## New phase in this version
- This phase was added to implement the latest decisions (multi-day route, automated verification, stored sighting images, self-learning).

## Architecture delta (what this phase changes in the system)
- Adds the sightings module: merged dwell time, UTC times, location snapshot, stored images, trail sync.

## Features delivered
- Sightings per case with images for comparison, grouped by local date.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /cases/:id/sightings`, `GET /sightings/:id`, `GET /sightings/:id/images/:imageId/signed-url`. Queue: `trail-sync`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `sightings`, `sighting_images`. Cloudinary sighting assets. Pinecone `trail`. Redis `camloc:{cameraId}`, `cache:sightings:*`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/sightings/
  domain/          entities/{sighting.entity.ts,sighting-image.entity.ts}  value-objects/  events/  interfaces/{sighting-repository.interface.ts,sighting-image-repository.interface.ts}  enums/
  application/     use-cases/{merge-into-sighting.use-case.ts,get-sighting.use-case.ts,list-sightings.use-case.ts,get-sighting-image-url.use-case.ts}  services/  dto/  mappers/{sighting.mapper.ts,sighting-image.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{sighting.repository.ts,sighting-image.repository.ts}  schemas/{sighting.schema.ts,sighting-image.schema.ts}  cache/{sightings-object-cache.service,sightings-list-cache.service,sightings-cache.keys,sightings-cache.module}.ts  messaging/{publishers/sightings.publisher.ts,processors/{trail-sync.processor.ts},contracts/}  sightings-queue.module.ts
                   websocket/{sightings.gateway,sightings.socket.service,sightings.socket.publisher,sightings.socket.events,sightings.socket.module}.ts
  presentation/    controllers/{sightings.controller.ts}  guards/  decorators/  dto/
  sightings.module.ts  sightings.tokens.ts
frontend/src/features/sightings/components/{sightings-list,sighting-card,sighting-status-badge,image-strip}.tsx
```

## Task summary (each task ends with one commit)
1. Create the Sighting and SightingImage entities and the migration, with the full module kit (repository, mapper, object cache, list cache, publisher, listener, service).
   - Commit: `feat(sightings): entities and module kit`
2. Implement DwellMergeService: a new candidate on the same camera and case within the merge window (default 5 minutes) extends the existing sighting (firstSeen, lastSeen, frameCount, better best crops).
   - Commit: `feat(sightings): dwell merge`
3. Record time and place correctly: corrected UTC timestamps only, a location snapshot taken at detection time (essential for phone cameras), and local dates computed at query time from the site time zone setting.
   - Commit: `feat(sightings): time and location snapshot`
4. Store the best face crop, best body crop, a context frame with the box and thumbnails as authenticated assets with SHA-256 hashes and ledger entries; reads use audited signed URLs.
   - Commit: `feat(sightings): sighting images and hashes`
5. Add the trail-sync processor: embed the stored crops through the ML trail endpoint when a sighting is created or improved, and delete the vectors when it is rejected or the case closes.
   - Commit: `feat(sightings): trail sync processor`
6. Add routes and the case Sightings tab with images, camera, time and status (the full compare view arrives in phase 45).
   - Commit: `feat(sightings): routes and sightings tab`

## Detailed instructions (do these in order)
**Task 1: Entities and module kit**
1. Create the Sighting and SightingImage schemas and the migration (indexes in the schema notes).
2. Create the module kit files (contracts, repository extending `BaseRepository`, mapper, object and list caches, publisher, cache listener, service). Commit.

**Task 2: Dwell merge**
1. `DwellMergeService` finds the open sighting for `(caseId, cameraId)` whose `lastSeenUtc` is within the merge window of the new candidate.
2. Merge: extend `lastSeenUtc`, add to `candidateIds`, add frame counts, keep the higher `bestProbability`, replace crops only when quality is higher. Otherwise create a new sighting. Commit.

**Task 3: Time and location**
1. Convert candidate time to corrected UTC (already corrected by ML) and store as `firstSeenUtc` and `lastSeenUtc`.
2. Read the camera location snapshot from Redis `camloc:{cameraId}` (updated by the mobile location endpoint) or the camera document and copy it into the sighting.
3. Add `localDate(utc, tz)` helper used only by mappers; the site time zone comes from settings. Commit.

**Task 4: Images**
1. For each new best crop: sanitise, hash, upload (authenticated), create the `SightingImage` row and a ledger entry. Generate a 160 px thumbnail for each.
2. Signed read URL route audited per access. Commit.

**Task 5: Trail sync**
1. `TrailSyncProcessor extends BaseProcessor` calls the ML `/trail/upsert` with the sighting id and image URLs after create or an improved crop.
2. On rejection or case close call `DELETE /trail`. Commit.

**Task 6: Routes and tab**
1. Controllers for the listed routes with permissions `sightings:read`.
2. Build the Sightings tab grouped by local date with skeletons and empty state. Commit and report.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ISightingRepository`, `IDwellMergePolicy`, `ISightingImageService`. Base classes: `BaseRepository`, `BaseService`, `BaseMapper`, `BaseProcessor`, `BaseObjectCache`, `BaseListCache`, `BasePublisher`.
- Extends: `SightingRepository`, `TrailSyncProcessor`, `SightingPublisher`. Implements: `FiveMinuteDwellMergePolicy`.
- Injected: media storage, ML client, cache, audit, settings. Polymorphism: other merge policies. Inheritance vs composition: repository and processor inherit shared skeletons; image handling is composed.
- **Layers and kit:** Sighting follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: sightings and image metadata (authoritative). Cloudinary: crops, context frames, thumbnails. Pinecone: `trail` vectors. Redis: caches and `camloc:{cameraId}`.

## Frontend rendering and component boundaries
- Sightings tab: server shell with a client list (TanStack Query, realtime updates). Files: `loading.tsx` (card skeletons), `error.tsx`.

## Implementation notes
- Store only UTC. A "local date" is always derived at read time from the current site time zone setting, so changing the setting never corrupts data.
- Merge window and best-crop rule: a new candidate replaces a stored crop only if its quality is higher; keep at most one face crop, one body crop and one context frame per sighting.
- Location snapshot: copy `{lat, lng, cameraName}` into the sighting at detection time. Phone cameras move, so never join to the camera's current position.

## Data schema
```ts
@Schema({ timestamps: true })
export class Sighting {
  @Prop({ required: true, index: true }) caseId: string; @Prop({ required: true, index: true }) cameraId: string;
  @Prop({ required: true }) firstSeenUtc: Date; @Prop({ required: true, index: true }) lastSeenUtc: Date;
  @Prop({ default: 1 }) frameCount: number; @Prop({ default: 1 }) candidateCount: number;
  @Prop({ type: { lat: Number, lng: Number, cameraName: String } }) location: SightingLocation;
  @Prop({ enum: SightingStatus, default: SightingStatus.Unverified, index: true }) status: SightingStatus;
  @Prop({ type: Object }) decision?: SightingDecision;   // method, reasons[], scores, thresholds, modelVersion, policyVersion
  @Prop({ type: [String] }) candidateIds: string[]; @Prop() bestProbability: number; @Prop() band: string;
  @Prop() spotCheck?: boolean; @Prop() reviewedBy?: string; @Prop() reviewedAt?: Date;
}
// indexes: { caseId: 1, firstSeenUtc: 1 }, { status: 1, caseId: 1 }, { cameraId: 1, lastSeenUtc: -1 }
@Schema({ timestamps: true })
export class SightingImage { @Prop({ index: true }) sightingId: string; @Prop({ enum: ['face','body','context','thumb'] }) kind: string;
  @Prop() publicId: string; @Prop() sha256: string; @Prop() quality?: number; @Prop() ledgerSeq?: number }
```

## Types and contracts
```ts
export enum SightingStatus { Unverified = 'unverified', MlVerified = 'ml_verified', Confirmed = 'confirmed', Rejected = 'rejected' }
export interface SightingDecision { method: 'auto' | 'human'; reasons: string[]; modelVersion: string; policyVersion: string; thresholds: Record<string, number>; scores: Record<string, number>; decidedAt: IsoDate }
export interface SightingDto { id: Id; caseId: Id; cameraId: Id; cameraName: string; location: { lat: number; lng: number }; firstSeenUtc: IsoDate; lastSeenUtc: IsoDate; localDate: string; status: SightingStatus; method?: 'auto' | 'human'; reasons: string[]; images: { kind: string; thumbUrl: string }[] }
export interface IDwellMergePolicy { shouldMerge(existing: Sighting, candidate: CandidateDto, now: Date): boolean }
```

## Server changes
- `modules/sightings/{contracts,entities,repositories,cache/{sighting-object,sighting-list}.cache.ts,publishers/sighting.publisher.ts,processors/trail-sync.processor.ts,listeners/sighting-cache.listener.ts,mappers,services/{sighting,dwell-merge}.service.ts,controllers}`.
- Routes: `GET /cases/:id/sightings`, `GET /sightings/:id`, `GET /sightings/:id/images/:imageId/signed-url`. Queue: `trail-sync`. Event: `SightingChanged`.

## Client changes
`frontend/src/features/sightings/components/{sightings-list,sighting-card,sighting-status-badge,image-strip}.tsx`, hooks `useSightings`, `useSighting`.

## UI specification
- Sightings tab: groups by local date (headers "Mon 16 Nov"), each card shows camera, time range, small crops, status badge (Confirmed, ML-verified, Needs check, Rejected) and reason lines for needs-check items.
- Empty state: "No sightings yet. Search is running."

## SOLID and design patterns
- Strategy (`IDwellMergePolicy`), Repository, Observer (sighting events to caches, realtime, trail sync), Template Method (processor), SRP.

## Acceptance criteria (all must be shown with real output)
- ten candidates from one camera within five minutes produce one sighting with the correct first and last seen
- times are stored in UTC and shown correctly for the site time zone including across midnight
- the location snapshot survives a phone camera moving later
- images verify by hash
- rejecting a sighting removes its images and vectors

## Rollback
disable the trail-sync processor; sightings remain readable

## Docs to update
DATA_MODEL, API, EVENTS, SECURITY, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
store images of people who did not become a candidate, or store a local date

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
