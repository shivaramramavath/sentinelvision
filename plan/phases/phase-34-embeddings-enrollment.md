# Phase 34: Embeddings and enrollment

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Reference photos become face and body vectors in Pinecone automatically in the background.

## Ready when (definition of ready)
- Phases 03, 05, 31, 33 done

## Updated in this version (latest decisions)
- `POST /enroll/check` runs the same detect, gate and embed code path as enroll but stores nothing and returns a verdict.

## Architecture delta (what this phase changes in the system)
- Adds embeddings, vector store, enrollment (ML) and the ML client plus enrollment processor (API).

## Features delivered
- Face and body vectors in Pinecone with `embeddingVersion`; automatic enrollment; cleanup when a case is no longer active.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- ML: `POST /embed/face`, `/embed/reid`, `/enroll`. Queue: `enroll-reference`, `watchlist-sync`. Socket: `reference.updated`.

- ML: `POST /enroll/check` (check only).

## Entities and data (Mongo, Redis, Pinecone, files)
- Pinecone: vectors `{referenceId}:{face|reid}` in namespace `active`. Mongo `reference_images` enrollment fields. Redis `cache:watchlist`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/watchlist/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{sync-watchlist.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{watchlist-object-cache.service,watchlist-list-cache.service,watchlist-cache.keys,watchlist-cache.module}.ts  messaging/{publishers/watchlist.publisher.ts,processors/{watchlist-sync.processor.ts},contracts/}  watchlist-queue.module.ts
  presentation/    controllers/{watchlist.controller.ts}  guards/  decorators/  dto/
  watchlist.module.ts  watchlist.tokens.ts
ml-service/src/models/{arcface,osnet}.py  ml-service/src/prediction/services/{enroll,pose_binner}.py  ml-service/src/infrastructure/pinecone_store.py  ml-service/src/api/routes/{embed,enroll}.py
```

## Task summary (each task ends with one commit)
1. IFaceEmbedder (ArcFaceEmbedder: aligned 112x112, 512-d, flip test-time augmentation, L2 normalised) and IBodyEmbedder (OsNetEmbedder, 512-d, 256x128 input, L2 normalised), batch capable and FP16 on CUDA; PoseBinner mapping yaw and pitch to bins.
   - Commit: `feat(ml): embedders and pose bins`
2. Python IVectorStore with PineconeStore (ids {referenceId}:{modality}; metadata caseId, poseBin, quality, modelVersion, imageId, source; namespace active); POST /embed/face and /embed/reid.
   - Commit: `feat(ml): pinecone store and embed endpoints`
3. POST /enroll {caseId, referenceId, imageUrl, source}: fetch via signed URL, detect, gate, embed what passes (a photo with no usable face still enrolls its body vector), upsert both indexes and return modalities, pose bin, quality, model version or a rejection reason.
   - Commit: `feat(ml): enroll endpoint`
4. NestJS IMlClient and FastApiClient (Adapter) with timeouts and retries; enroll-reference job on ReferenceUploaded that updates the ReferenceImage, writes audit and emits reference.updated; failures retry then mark failed.
   - Commit: `feat(references): enrollment job`
5. watchlist-sync job and listeners: CaseStatusChanged and ReferenceDeleted delete vectors with deleteByFilter; reactivated cases re-enroll; Redis cache:watchlist refreshed.
   - Commit: `feat(cases): watchlist sync and cleanup`
6. Reference cards show status, modalities, pose bin and plain-language rejection reasons.
   - Commit: `feat(web): enrollment status ui`

## Detailed instructions (do these in order)
**Task 1: Embedders and pose bins**
1. `ArcFaceEmbedder` and `OsNetEmbedder` extend `BaseModelPredictor`; ArcFace aligns to 112x112 with five landmarks, runs original and flipped images and averages; OSNet resizes to 256x128; both L2-normalise.
2. Read the embedding dimension from the model config and assert it equals `EMBEDDING_DIM` and the Pinecone index dimension; set `embeddingVersion`. Commit.

**Task 2: Pinecone store and endpoints**
1. `PineconeStore` implements the Python `IVectorStore`; ids `{referenceId}:{modality}`; metadata includes `embeddingVersion`.
2. Add `/embed/face` and `/embed/reid`. Commit.

**Task 3: Enroll**
1. `/enroll` downloads from an allowlisted host (Cloudinary only), detects, gates, embeds, upserts and returns the response; a photo with no usable face still enrolls the body. Commit.

**Task 4: NestJS client and job**
1. `BaseMLClient` handles base URL, service token, timeouts, retries, error mapping; `FastApiClient extends BaseMLClient implements IMlClient`.
2. `EnrollProcessor extends BaseProcessor` calls `enroll`, updates the `ReferenceImage`, audits and emits `reference.updated`. Commit.

**Task 5: Watchlist sync**
1. Listeners for `CaseStatusChanged` and `ReferenceDeleted` delete vectors by filter; reactivated cases re-enqueue enrollment; refresh `cache:watchlist`. Commit.

**Task 6: UI**
1. Show enrollment states and modality chips, Retry on failed. Test with real photos. Commit and report.

**Addition (Task 3):** implement `/enroll/check` by calling the same `EnrollService.analyse()` used by `/enroll`, so the verdict can never differ from what enrollment would do. The check returns the verdict (good, limited, unusable), modalities, pose bin, quality and reasons; it never writes to Pinecone.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IFaceEmbedder`, `IBodyEmbedder`, `IVectorStore`, `IMlClient`. Base classes: `BaseModelPredictor` (Python), `BaseMLClient` (TypeScript), `BaseProcessor`.
- Extends: `ArcFaceEmbedder`, `OsNetEmbedder` extend `BaseModelPredictor`; `FastApiClient extends BaseMLClient`. Abstract: `predict`, `embed`. Overridden: `embed`.
- Injected: store, detector, embedder into `EnrollService`. Polymorphism: embedders and vector stores swappable. Inheritance: predictors share lifecycle; the client base shares HTTP concerns.
- **Layers and kit:** Watchlist follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: reference status and metadata. Pinecone: face and body vectors with `embeddingVersion` metadata, namespace `active`. Cloudinary: image source. Redis: watchlist cache and queue.

## Frontend rendering and component boundaries
- Reference cards are client components inside the references tab; status updates arrive by socket.

## Implementation notes
- Vector id scheme `{referenceId}:{face|reid}`; metadata includes `caseId` so deleteByFilter works. Always L2-normalise before upsert and query.
- Pose bins: face by yaw (`frontal` |yaw|<15, `left` -45..-15, `right` 15..45); body by keypoint orientation (`front`, `back`, `side`). Stored as strings.
- Read the embedding dimension from the model config; never assume 512. Assert it equals `EMBEDDING_DIM` and the Pinecone index dimension at startup and fail fast otherwise. Stamp `embeddingVersion` on every vector so versions are never mixed.
- Enrollment is idempotent: re-enrolling a reference overwrites its vectors by id.

## Data schema
Pinecone record:
```json
{ "id": "6740...:face", "values": [512 floats], "metadata": { "caseId": "...", "imageId": "...", "poseBin": "frontal", "quality": 0.82, "modelVersion": "arcface-w600k-r50@1", "embeddingVersion": "arcface-w600k-r50@1:512", "source": "uploaded" } }
```
ReferenceImage fields from Phase 31 are updated: `enrollmentStatus`, `vectorIds`, `poseBin`, `quality`, `modelVersion`, `rejectReason`.

## Types and contracts
```python
class EnrollRequest(BaseModel): caseId: str; referenceId: str; imageUrl: HttpUrl; source: Literal["uploaded","promoted"] = "uploaded"
class EnrollResponse(BaseModel): status: Literal["enrolled","rejected"]; modalities: list[Literal["face","reid"]]; poseBin: str | None; quality: float | None; modelVersion: str; rejectReason: str | None
class IFaceEmbedder(Protocol):
    def embed(self, aligned_faces: np.ndarray) -> np.ndarray: ...   # (N,512) L2-normalised
class IBodyEmbedder(Protocol):
    def embed(self, body_crops: np.ndarray) -> np.ndarray: ...
```
```ts
export interface IMlClient { enroll(req: EnrollRequest): Promise<EnrollResponse>; embedReid(image: Buffer): Promise<number[]>; match(images: Buffer[]): Promise<MatchResult[]> }
```

## Server changes
- ML: `app/models/{arcface,osnet}.py`, `app/services/{enroll,pose_binner,pinecone_store}.py`, routers `embed`, `enroll`.
- API: `infra/ml/{ml-client.interface,fastapi.client}.ts`, `references/enroll.processor.ts`, `watchlist/{watchlist.service,watchlist.listener}.ts`; SSRF protection: the ML service only fetches URLs whose host is in an allowlist (Cloudinary).

## Client changes
- Update `reference-card` to show enrollment states and modality chips; socket `reference.updated` refreshes the grid.

## UI specification
- Card states: Pending (grey dot, "Waiting for processing", subtle shimmer), Enrolled (green dot, chips "Face" and "Body", pose label), Rejected (red dot, reason in plain words such as "No person found" or "Too blurry"), Failed (amber dot, "Processing failed" with Retry button).
- Case header shows "Watchlist: N photos active" once at least one is enrolled; with none it shows "Not searchable yet".

## SOLID and design patterns
- Adapter (`PineconeStore`, `FastApiClient`), Strategy (embedders), Observer (case or reference events trigger sync), Template Method (`EnrollProcessor`), DIP (`IMlClient` token).

## Acceptance criteria (all must be shown with real output)
- enrolling 3 real photos puts vectors in both indexes
- a stored vector queried returns itself near 1.0 and a different person scores clearly lower
- closing the case removes vectors
- killing ML mid-job retries and succeeds
- enrollment of one photo under 5 s
- the check verdict equals the enrollment outcome for the same photo
- the check writes nothing

## Rollback
delete vectors by caseId; references revert to pending

## Docs to update
DATA_FLOW (flow B), DATA_MODEL, API, EVENTS, ENVIRONMENT, DECISIONS (ML owns Pinecone upserts), CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
match live footage

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
