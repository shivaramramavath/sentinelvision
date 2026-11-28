# Phase 31: Reference photo upload and storage

**Part 5: Cases and privacy** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Investigators attach 1-5 reference photos; photos are sanitised, hashed and stored securely.

## Ready when (definition of ready)
- Phases 03 and 30 done

## Updated in this version (latest decisions)
- Instant photo check before a case opens: each uploaded photo is analysed in memory and shown as Good, Limited (body only) or Not usable.
- A case's last accepted reference cannot be deleted while the case is active.

## Architecture delta (what this phase changes in the system)
- Adds the references module with an upload validator chain and a sanitising pipeline.

## Features delivered
- Upload 1-5 photos, sanitise, hash, store, signed reads.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST/GET /cases/:id/references`, `DELETE /cases/:id/references/:refId`.

- API: `POST /cases/:id/references/check` (multipart, in memory, nothing stored). ML: `POST /enroll/check`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `reference_images`. Cloudinary `sentinel/cases/{caseId}/references`. Redis `cache:references:*`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/references/
  domain/          entities/{reference-image.entity.ts}  value-objects/  events/  interfaces/{reference-image-repository.interface.ts}  enums/
  application/     use-cases/{check-reference-photo.use-case.ts,upload-reference.use-case.ts,delete-reference.use-case.ts,list-references.use-case.ts}  services/  dto/  mappers/{reference-image.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{reference-image.repository.ts}  schemas/{reference-image.schema.ts}  cache/{references-object-cache.service,references-list-cache.service,references-cache.keys,references-cache.module}.ts  messaging/{publishers/references.publisher.ts,processors/{enroll-reference.processor.ts},contracts/}  references-queue.module.ts
                   websocket/{references.gateway,references.socket.service,references.socket.publisher,references.socket.events,references.socket.module}.ts
  presentation/    controllers/{references.controller.ts}  guards/  decorators/  dto/
  references.module.ts  references.tokens.ts
  (application/validators/{file-type,size,dimension,count}.validator.ts, infrastructure/adapters/sharp-image.sanitizer.ts)
frontend/src/features/references/components/{reference-uploader,reference-grid,reference-card,reference-viewer}.tsx
```

## Task summary (each task ends with one commit)
1. ReferenceImage schema (caseId, publicId, sha256, width, height, bytes, source uploaded|promoted, poseBin, quality, vectorIds, modelVersion, enrollmentStatus pending|enrolled|rejected|failed, rejectReason, uploadedBy).
   - Commit: `feat(references): schema`
2. Upload validation: magic-byte file type (JPEG, PNG, WebP), max 8 MB, min 160 px short side, max 5 uploaded per case.
   - Commit: `feat(references): upload validation`
3. Sanitise with sharp (apply EXIF orientation, strip all metadata, cap longest side 2048 px, re-encode JPEG), compute SHA-256 of the processed bytes before upload, store as an authenticated asset; never keep the original.
   - Commit: `feat(references): sanitise hash store`
4. Signed 300 s read URLs generated per request and audited; delete endpoint emitting ReferenceDeleted; ReferenceUploaded event for Phase 34.
   - Commit: `feat(references): signed read delete events`
5. UI: dropzone with per-file progress and the instant check result (Good, Limited, Not usable with a plain reason), thumbnail grid with status badges and delete, and the Open case button state.
   - Commit: `feat(web): references tab with instant photo check`

## Detailed instructions (do these in order)
**Task 1: Schema**
1. Create `ReferenceImage` schema and migration with `{caseId, createdAt}` index. Commit.

**Task 2: Validation chain**
1. Implement validators as a chain: `FileTypeValidator` (magic bytes), `SizeValidator` (8 MB), `DimensionValidator` (min 160 px), `CountValidator` (max 5 per case); each returns a precise error code.
2. Commit.

**Task 3: Sanitise, hash, store**
1. `SharpImageSanitizer implements IImageSanitizer`: rotate by EXIF, resize longest side to 2048, convert to JPEG, strip metadata; hash the resulting buffer.
2. Upload through `IMediaStorage` into `sentinel/cases/{caseId}/references`; save the row (status pending). Commit.

**Task 4: Read, delete, events**
1. `GET` generates a 300 second signed URL per image and audits access; `DELETE` removes storage and row and emits `ReferenceDeleted`; upload emits `ReferenceUploaded`. Commit.

**Task 5: UI**
1. Build the tab with dropzone, per-file progress, grid, status badges and lightbox. Test with a renamed `.exe`, an oversized and a tiny image. Commit and report.

**Additions for the instant check**
1. `POST /cases/:id/references/check` accepts one photo, validates it with the same validator chain, calls ML `/enroll/check` and returns `{verdict: good|limited|unusable, modalities, reasons[]}`. Rate limit it (10 per minute per user) and target p95 under 3 s.
2. Nothing is stored by the check. Only after the user continues is the sanitised photo uploaded and enrolled.
3. Verdict rules: `good` = usable face (frontal enough, sharp, big enough); `limited` = body usable but no usable face (warn that accuracy is lower and sightings will always need a human); `unusable` otherwise.
4. Block deletion of the last accepted reference of an active case with `REFERENCE_LAST_ACTIVE`.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IImageSanitizer`, `IUploadValidator`, `IReferenceRepository`. Base classes: abstract `BaseUploadValidator` with `next` link for the chain. Extends: the four validators.
- Overridden: `validate`. Injected: sanitizer, storage, repository, event emitter. Polymorphism: validators handled uniformly in the chain.
- Inheritance: validators share link handling (Chain of Responsibility); sanitizer composes sharp.
- **Layers and kit:** Reference follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: reference metadata and hash. Cloudinary: image bytes (authenticated). Pinecone: not yet (Phase 34). Redis: none.

## Frontend rendering and component boundaries
- References tab: server shell, client islands for uploader and grid. Files: `loading.tsx` (grid skeleton), `error.tsx`.

## Implementation notes
- Use `file-type` for magic-byte detection; do not trust the extension or `Content-Type` header.
- `sharp(buffer).rotate()` applies EXIF orientation; calling `.withMetadata()` is forbidden because it keeps metadata.
- Hash the final processed buffer, upload exactly those bytes, store the hash.

## Data schema
```ts
@Schema({ timestamps: true })
export class ReferenceImage {
  @Prop({ required: true, index: true }) caseId: string;
  @Prop({ required: true }) publicId: string; @Prop({ required: true }) sha256: string;
  @Prop() width: number; @Prop() height: number; @Prop() bytes: number;
  @Prop({ enum: ['uploaded', 'promoted'], default: 'uploaded' }) source: string;
  @Prop() poseBin?: string; @Prop() quality?: number; @Prop({ type: [String], default: [] }) vectorIds: string[]; @Prop() modelVersion?: string;
  @Prop({ enum: EnrollmentStatus, default: EnrollmentStatus.Pending }) enrollmentStatus: EnrollmentStatus; @Prop() rejectReason?: string;
  @Prop() uploadedBy: string;
}
// indexes: { caseId: 1, createdAt: -1 }
```

## Types and contracts
```ts
export enum EnrollmentStatus { Pending = 'pending', Enrolled = 'enrolled', Rejected = 'rejected', Failed = 'failed' }
export interface ReferenceDto { id: Id; caseId: Id; thumbUrl: string; url: string; urlExpiresAt: IsoDate; width: number; height: number; source: 'uploaded' | 'promoted'; enrollmentStatus: EnrollmentStatus; modalities?: ('face' | 'reid')[]; poseBin?: string; rejectReason?: string }
export interface IImageSanitizer { sanitize(input: Buffer): Promise<{ data: Buffer; width: number; height: number; sha256: string }> }
```

## Server changes
- `references/{references.module,controller,service,repository,image-sanitizer,upload-validator}.ts`; routes `POST /cases/:id/references` (multipart, max 5 files), `GET /cases/:id/references`, `DELETE /cases/:id/references/:refId`; events `ReferenceUploaded`, `ReferenceDeleted`.

## Client changes
- `frontend/src/features/references/components/{reference-uploader,reference-grid,reference-card,reference-viewer}.tsx`, `frontend/src/features/references/hooks/{use-references,use-upload-reference}.ts`, `frontend/src/features/reference/schemas/reference.schema.ts`.

## UI specification
- References tab: dashed dropzone (copy "Drop photos here or browse; 1 to 5 clear photos, face visible if possible"), per-file progress bars while uploading, then a grid (2 columns mobile, 4 desktop) of square thumbnails.
- Card overlay (bottom): status dot and label (Pending, Enrolled, Rejected, Failed) and, if rejected, a one-line reason; overflow menu with View and Delete. Click opens a lightbox sheet with the full image, size, hash (first 8 characters) and upload time.
- Validation messages are specific ("Image is too small: at least 160 px"); a disabled dropzone with the text "Maximum of 5 photos reached".

## SOLID and design patterns
- Strategy (`IImageSanitizer`), Chain of Responsibility (validators: type, size, dimensions, count), Repository, Adapter (media storage), Observer (events trigger enrollment later).

## Acceptance criteria (all must be shown with real output)
- a renamed .exe, oversized and tiny files are rejected
- GPS EXIF is gone
- stored hash equals the downloaded asset's hash
- signed URLs expire
- a sixth upload is refused
- upload of 5 MB under 3 s
- the check returns a verdict in under 3 s p95 and stores nothing
- a body-only photo gives a Limited verdict with the warning
- the last accepted reference of an active case cannot be deleted

## Rollback
delete uploaded assets by case; rows are independent

## Docs to update
API, DATA_MODEL, SECURITY, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
run face detection or embeddings

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
