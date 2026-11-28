# Phase 20: Camera entity and CRUD

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Register, edit, list and remove CCTV and mobile cameras with location and orientation.

## Ready when (definition of ready)
- Phases 15 and 19 done

## Architecture delta (what this phase changes in the system)
- Adds the cameras module with encrypted RTSP, ingest factory, geo queries and the full module kit.

## Features delivered
- Camera CRUD, map list, audited RTSP reveal.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET/POST /cameras`, `GET/PATCH/DELETE /cameras/:id`, `GET /cameras/map`, `POST /cameras/:id/reveal-rtsp`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `cameras`. Redis `cache:cameras:camera:{id}`, `cache:cameras:list:*`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/cameras/
  domain/          entities/{camera.entity.ts}  value-objects/  events/  interfaces/{camera-repository.interface.ts}  enums/
  application/     use-cases/{create-camera.use-case.ts,update-camera.use-case.ts,delete-camera.use-case.ts,get-camera.use-case.ts,list-cameras.use-case.ts,get-camera-map.use-case.ts,reveal-rtsp-url.use-case.ts}  services/  dto/  mappers/{camera.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{camera.repository.ts}  schemas/{camera.schema.ts}  cache/{cameras-object-cache.service,cameras-list-cache.service,cameras-cache.keys,cameras-cache.module}.ts  messaging/{publishers/cameras.publisher.ts,contracts/}  cameras-queue.module.ts
                   websocket/{cameras.gateway,cameras.socket.service,cameras.socket.publisher,cameras.socket.events,cameras.socket.module}.ts
  presentation/    controllers/{cameras.controller.ts}  guards/  decorators/  dto/
  cameras.module.ts  cameras.tokens.ts
  (application/services/camera-ingest.factory.ts, infrastructure/adapters/aes-gcm.secret-box.ts)
```

## Task summary (each task ends with one commit)
1. Camera schema: type cctv|mobile, name, GeoJSON location, heading 0-359, fovDeg, rangeM, rtspUrlEncrypted, deviceId, clockOffsetMs, status registered|online|offline|disabled, lastHeartbeatAt; indexes 2dsphere, status, type.
   - Commit: `feat(cameras): camera schema`
2. ISecretBox (AES-256-GCM) encrypting RTSP URLs; responses never include them except an audited reveal endpoint for super_admin.
   - Commit: `feat(cameras): encrypted rtsp urls`
3. ICameraRepository and CamerasService with validation (ranges, FOV 10-360, unique name). CameraIngestFactory returns an RtspIngest or WebRtcIngest descriptor (Factory pattern).
   - Commit: `feat(cameras): repository service factory`
4. Routes: list (type, status, bbox, pagination), get, create, update, soft delete, and a lightweight GET /cameras/map.
   - Commit: `feat(cameras): camera routes`
5. Redis cache for the map list and lookups with invalidation on every write; audit entries for create, update, delete, disable and reveal.
   - Commit: `feat(cameras): cache and audit`

## Detailed instructions (do these in order)
**Task 1: Schema and migration**
1. Create the `Camera` schema and a migration with the 2dsphere, status/type and unique name indexes.
2. Mapper converts GeoJSON `[lng,lat]` to `{lat,lng}`. Commit.

**Task 2: SecretBox**
1. `ISecretBox` and `AesGcmSecretBox` (32-byte key from env, random 12-byte IV per value, output `iv.tag.cipher` base64). Test round trip and tamper failure. Commit.

**Task 3: Repository, service, factory**
1. `CameraRepository extends BaseRepository<Camera>` adds `findInBbox` and `findByStatus`. `CamerasService` validates and encrypts the RTSP URL before saving.
2. `CameraIngestFactory.for(camera)` returns `RtspIngest` or `WebRtcIngest`. Commit.

**Task 4: Routes**
1. Implement list, get, create, update, soft delete and `GET /cameras/map`; `POST /cameras/:id/reveal-rtsp` is step-up and audited.
2. Pagination uses cursors. Commit.

**Task 5: Cache and audit**
1. Cache the map list and per-camera lookups; invalidate in the service after each write; emit `CameraCreated|Updated|Disabled|Deleted`.
2. Record audit entries. Test p95 with a populated test database. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ICameraRepository`, `ISecretBox`, `IIngestFactory`. Base classes: `BaseRepository`, `BaseService`.
- Extends/implements: `CameraRepository extends BaseRepository<Camera> implements ICameraRepository`; `RtspIngest` and `WebRtcIngest` implement `IngestDescriptor`.
- Injected: repository, secret box, cache, event emitter. Polymorphism: ingest kinds handled uniformly by the stream module. Inheritance vs composition: repository inherits shared CRUD; ingest descriptors compose data, no shared behaviour.
- **Layers and kit:** Camera follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: cameras (authoritative). Redis: cached map list and lookups (TTL 60 s, invalidated on write). Pinecone: not used.

## Implementation notes
- GeoJSON order is `[longitude, latitude]`; convert once at the boundary (DTO mapper) so the web always uses `{lat, lng}`.
- RTSP URL encryption: AES-256-GCM with a random 12-byte IV per value; store `iv.tag.cipher` as base64 parts. Key from `SECRET_BOX_KEY` (32 bytes base64).

## Data schema
```ts
@Schema({ timestamps: true })
export class Camera {
  @Prop({ enum: CameraType, required: true }) type: CameraType;
  @Prop({ required: true, unique: true, trim: true }) name: string;
  @Prop() description?: string;
  @Prop({ type: { type: String, enum: ['Point'], default: 'Point' }, coordinates: [Number] }) location: { type: 'Point'; coordinates: [number, number] };
  @Prop({ min: 0, max: 359 }) heading: number;
  @Prop({ min: 10, max: 360 }) fovDeg: number;
  @Prop({ default: 40 }) rangeM: number;
  @Prop() rtspUrlEncrypted?: string;              // cctv only
  @Prop() deviceId?: string;                      // mobile only
  @Prop({ default: 0 }) clockOffsetMs: number;
  @Prop({ enum: CameraStatus, default: CameraStatus.Registered }) status: CameraStatus;
  @Prop() lastHeartbeatAt?: Date;
  @Prop() createdBy: string; @Prop({ default: null }) deletedAt: Date | null;
}
// indexes: location 2dsphere; { status: 1, type: 1 }; { name: 1 } unique
```

## Types and contracts
```ts
export enum CameraType { Cctv = 'cctv', Mobile = 'mobile' }
export enum CameraStatus { Registered = 'registered', Online = 'online', Offline = 'offline', Disabled = 'disabled' }
export class CreateCameraDto { @IsEnum(CameraType) type: CameraType; @IsString() @Length(2, 80) name: string; @IsLatitude() lat: number; @IsLongitude() lng: number;
  @IsInt() @Min(0) @Max(359) heading: number; @IsInt() @Min(10) @Max(360) fovDeg: number; @IsInt() @Min(5) @Max(300) rangeM: number; @IsOptional() @IsString() rtspUrl?: string }
export interface CameraDto { id: Id; type: CameraType; name: string; lat: number; lng: number; heading: number; fovDeg: number; rangeM: number; status: CameraStatus; clockOffsetMs: number; lastHeartbeatAt?: IsoDate }
export interface IngestDescriptor { kind: 'rtsp-pull' | 'webrtc-publish'; pathName: string; sourceUrl?: string }
export interface ISecretBox { encrypt(plain: string): string; decrypt(blob: string): string }
```

## Server changes
- `cameras/{cameras.module,controller,service,repository,mappers,camera-ingest.factory,secret-box}.ts`; routes list/get/create/update/delete, `GET /cameras/map`, `POST /cameras/:id/reveal-rtsp` (super_admin, step-up, audited).
- Cache keys `cache:cameras:map`, `cache:camera:{id}` invalidated in the service after every write; events `CameraCreated|Updated|Disabled|Deleted`.

## Client changes
None yet (page in Phase 29).

## UI specification
None.

## SOLID and design patterns
- Repository, Factory (`CameraIngestFactory` returns descriptors by type), Strategy (`ISecretBox` swap for KMS later), Observer (events trigger provisioning and cache invalidation), ISP (read vs write repo methods).

## Acceptance criteria (all must be shown with real output)
- CRUD works per the permission matrix
- bbox query returns the right cameras
- RTSP URL is encrypted at rest and absent from normal responses
- cached map list p95 under 50 ms

## Rollback
revert; soft-deleted cameras remain recoverable

## Docs to update
API, DATA_MODEL, SECURITY, EVENTS, CODEMAP, FEATURES, ENVIRONMENT (SECRET_BOX_KEY), PROGRESS, CHANGELOG, TESTING

## Do NOT
connect to any stream

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
