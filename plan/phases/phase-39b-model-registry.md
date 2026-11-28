# Phase 39b: Model registry and artifact integrity

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Models are loaded only from versioned, hash-verified artifacts, activated and rolled back by an auditable admin action.

## Ready when (definition of ready)
- Phases 11b, 34, 38b and 39 done

## Architecture delta (what this phase changes in the system)
- Adds the model registry and integrity checks; versioned vector indexes.

## Features delivered
- Verified loading, activation and rollback, blue and green index swap.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /admin/models`, `POST /admin/models/:name/:version/activate`, `POST /admin/models/:name/rollback`. Redis channel `models:changed`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `model_versions`. Pinecone versioned indexes. MLflow registry.

## Folder structure (files created or changed in this phase)
```text
backend/modules/models/
  domain/          entities/{model-version.entity.ts}  value-objects/  events/  interfaces/{model-version-repository.interface.ts}  enums/
  application/     use-cases/{list-models.use-case.ts,activate-model.use-case.ts,rollback-model.use-case.ts}  services/  dto/  mappers/{model-version.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{model-version.repository.ts}  schemas/{model-version.schema.ts}  cache/{models-object-cache.service,models-list-cache.service,models-cache.keys,models-cache.module}.ts  messaging/{publishers/models.publisher.ts,contracts/}  models-queue.module.ts
  presentation/    controllers/{models.controller.ts}  guards/  decorators/  dto/
  models.module.ts  models.tokens.ts
ml-service/src/models/registry/{registry,mlflow_registry,manifest,loader}.py
ml-service/scripts/rebuild_vectors.py
```

## Task summary (each task ends with one commit)
1. Define IModelRegistry (register, get_active, list, promote, rollback) and implement MlflowModelRegistry with an artifact store.
   - Commit: `feat(ml): model registry interface and mlflow implementation`
2. Define the artifact manifest (name, version, files with SHA-256, input shape, embedding dimension, preprocessing config, metrics, dataset hash, created_at) and a loader that verifies hashes and the dimension.
   - Commit: `feat(ml): artifact manifest and verified loader`
3. Load the active version of each model type at service startup, expose them on GET /models, and refuse inference for any model whose hash check fails.
   - Commit: `feat(ml): load active models at startup`
4. API side: a ModelVersion collection and admin endpoints to list, activate and roll back (step-up, audit entry) that call the ML registry and publish a models-changed message.
   - Commit: `feat(models): admin activation and rollback`
5. Vector index versioning: when an embedder version changes, create a new index or namespace, run a resumable re-embed job, then swap through the ACTIVE_VECTOR_INDEX setting (blue and green), keeping the old index for rollback.
   - Commit: `feat(models): versioned vector indexes`
6. Tests: a tampered artifact fails to load, activation and rollback work, and the index swap returns the same top matches on a sample.
   - Commit: `test(models): registry and swap tests`

## Detailed instructions (do these in order)
**Task 1: Registry**
1. `IModelRegistry` and `MlflowModelRegistry`; states pending, active, retired recorded as MLflow aliases and mirrored in Mongo. Commit.

**Task 2: Manifest and loader**
1. Write `ArtifactManifest` and `VerifiedArtifactLoader.load(name, version)`: verify each file hash, embedding dimension equals index dimension, preprocessing config present. Commit.

**Task 3: Startup**
1. At startup load the active version of every model type through the loader; refuse inference for a failing model and report in `/ready` and `/models`. Commit.

**Task 4: Admin API**
1. NestJS `ModelsService` with list, activate and rollback calling the ML registry through `IMlClient`; step-up, audit entry, publish `models:changed` on Redis so ML reloads. Commit.

**Task 5: Index versioning**
1. When the embedder `embeddingVersion` changes, create `sentinel-face-v{n}`, run the resumable `rebuild-vectors` job, compare top matches against the old index on a sample, then switch `ACTIVE_VECTOR_INDEX` and keep the old index for rollback. Commit.

**Task 6: Tests**
1. Tamper test, activate, rollback, and index swap parity. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IModelRegistry`, `IArtifactLoader`. Base classes: `BaseService`. Implements: `MlflowModelRegistry`, `VerifiedArtifactLoader`.
- Injected: registry and loader into the model service and startup. Polymorphism: S3 or local storage backends replace MLflow artifacts. Inheritance vs composition: composition of loader and registry.
- **Layers and kit:** ModelVersion follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: `model_versions` (authoritative metadata). MLflow and object storage: artifacts. Pinecone: versioned indexes. Redis: `models:changed` pub/sub.

## Implementation notes
- Registry stages: `pending`, `active`, `retired`. Only one active version per model type. Promotion and rollback are the only transitions.
- Verify on load: file hashes, embedding dimension equals the index dimension, preprocessing config present.

## Data schema
```ts
@Schema({ timestamps: true })
export class ModelVersion {
  @Prop({ required: true }) name: string; @Prop({ required: true }) version: string;
  @Prop({ enum: ['pending', 'active', 'retired'], default: 'pending' }) status: string;
  @Prop({ type: Object }) metrics: Record<string, number>; @Prop() datasetSha256: string; @Prop() embeddingDim?: number;
  @Prop() activatedBy?: string; @Prop() activatedAt?: Date;
}
// indexes: { name: 1, version: 1 } unique; { name: 1, status: 1 }
```

## Types and contracts
```python
class IModelRegistry(Protocol):
    def register(self, manifest: ArtifactManifest) -> str: ...
    def get_active(self, name: str) -> LoadedModel: ...
    def promote(self, name: str, version: str, actor: str) -> None: ...
    def rollback(self, name: str, actor: str) -> str: ...
class ArtifactManifest(BaseModel): name: str; version: str; files: dict[str, str]; input_shape: list[int]; embedding_dim: int | None; metrics: dict[str, float]; dataset_sha256: str
```

## Server changes
ML: `app/registry/{registry,mlflow_registry,manifest,loader}.py`; API: `models/{models.module,controller,service,repository}.ts` with `GET /admin/models`, `POST /admin/models/:name/:version/activate`, `POST /admin/models/:name/rollback`.

## Client changes
Models page cards with Activate and Rollback (extends Phase 53 UI).

## UI specification
Activation dialog lists the version, its metrics, the dataset hash, a warning when the embedding version changes ("a vector rebuild is required"), and requires step-up.

## SOLID and design patterns
- Registry, Strategy (storage backends), Command (promote, rollback), Adapter (MLflow), DIP.

## Acceptance criteria (all must be shown with real output)
- a modified file in an artifact blocks loading with a clear error
- activation changes the model used on the next request without restart
- rollback restores the previous one
- every activation is in the audit ledger

## Rollback
roll back to the previous active version

## Docs to update
ARCHITECTURE, DATA_MODEL (model_versions), API, SECURITY, CODEMAP, DECISIONS, RUNBOOK, PROGRESS, CHANGELOG, TESTING

## Do NOT
allow silent model changes or load unverified weights

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
