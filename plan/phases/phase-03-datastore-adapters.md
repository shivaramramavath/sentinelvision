# Phase 03: MongoDB, Pinecone and Cloudinary adapters

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
NestJS reaches MongoDB Atlas, Pinecone and Cloudinary only through interfaces and adapters.

## Ready when (definition of ready)
- real MongoDB Atlas URI, Pinecone API key, Cloudinary credentials (ask the user if missing)

## Updated in this version (latest decisions)
- Config gains `SITE_TIMEZONE` (display only). All stored times are UTC.
- Base classes and adapters now live under `backend/libs`; repositories map between schemas and domain entities.

## Architecture delta (what this phase changes in the system)
- Introduces the infra layer: interfaces (`IVectorStore`, `IMediaStorage`) with adapters, and the `core/` base classes (BaseEntity, BaseException, BaseRepository, BaseMapper).

## Features delivered
- Typed config with fail-fast validation, Mongo connection, Pinecone and Cloudinary adapters, startup connection check.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None new (status exposed to health in Phase 04).

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo: none (a throwaway `healthcheck` collection in tests). Pinecone: indexes `sentinel-face`, `sentinel-reid` (512-d, cosine). Cloudinary: folder `sentinel/`.

## Folder structure (files created or changed in this phase)
```text
backend/libs/core/domain/{entities/base.entity.ts,interfaces/repository.interface.ts,value-objects/}
backend/libs/core/application/{exceptions/base.exception.ts,contracts/base.mapper.ts,services/base.service.ts}
backend/libs/configuration/{configuration.module.ts,validation.schema.ts,database.config.ts}
backend/libs/infrastructure/database/{database.module.ts,mongoose/,base/base.repository.ts}
backend/libs/infrastructure/external/vector/{vector-store.interface,pinecone.adapter}.ts
backend/libs/infrastructure/storage/{media-storage.interface,cloudinary.adapter}.ts
backend/scripts/pinecone-setup.ts  backend/libs/observability/health/connections-status.service.ts
```

## Task summary (each task ends with one commit)
1. Typed config with validation (zod or joi) for MONGODB_URI, PINECONE_*, CLOUDINARY_*. The app fails fast with a clear message when a value is missing.
   - Commit: `feat(api): typed config validation`
2. Mongo module with @nestjs/mongoose, connection event logging, graceful shutdown, plus BaseRepository interface and an abstract Mongo implementation (Repository pattern). Also create BaseMapper (entity to DTO) in core/.
   - Commit: `feat(api): mongo module, base repository and mapper`
3. IVectorStore (ensureIndex, upsert, query, fetch, deleteByIds, deleteByFilter) with DI token VECTOR_STORE and PineconeAdapter. Translate vendor errors into InfraError.
   - Commit: `feat(api): vector store interface and pinecone adapter`
4. IMediaStorage (upload as authenticated asset, delete, signedUrl with ttl) with token MEDIA_STORAGE and CloudinaryAdapter.
   - Commit: `feat(api): media storage interface and cloudinary adapter`
5. Script infra:pinecone creating indexes sentinel-face and sentinel-reid (512-d, cosine) if missing.
   - Commit: `chore(api): pinecone index script`
6. Startup check that verifies all three connections and exposes a ConnectionsStatusService for health.
   - Commit: `feat(api): startup connection checks`

## Detailed instructions (do these in order)
**Task 1: Typed config**
1. Create `backend/libs/configuration/env.schema.ts` with a zod schema for all Phase 03 variables and a `loadEnv()` that parses `process.env` once.
2. Create a Nest `ConfigModule` exposing a typed `AppConfig` provider; no other file may read `process.env`.
3. Test: remove a variable, the app must exit with a message naming the missing key. Commit.

**Task 2: Mongo and BaseRepository**
1. Install `@nestjs/mongoose` and `mongoose`. Create `DatabaseModule` with `MongooseModule.forRootAsync` using `AppConfig`; set `autoIndex: false`.
2. Create `BaseEntity` (id, createdAt, updatedAt, deletedAt) and `BaseException` (code, status, details) in `common/`.
3. Create the interface `IRepository<T>` (create, findById, findOne, find, update, softDelete) and abstract `BaseRepository<T extends BaseEntity>` implementing it over a Mongoose model; it always filters `deletedAt: null`. Subclasses add only domain queries.
4. Integration test with a throwaway `healthcheck` collection. Commit.

**Task 3: Vector store**
1. Define `IVectorStore` (see types) and the DI token `VECTOR_STORE`.
2. Implement `PineconeAdapter`: construct the client from config, batch upserts of 100, translate vendor errors to `InfraError` with `retryable` set for timeouts, 429 and 5xx.
3. Contract test file `vector-store.contract.ts` that any adapter must pass; run it against Pinecone namespace `test`. Commit.

**Task 4: Media storage**
1. Define `IMediaStorage` and token `MEDIA_STORAGE`; implement `CloudinaryAdapter` with `type: 'authenticated'` uploads and `signedUrl` built with the Cloudinary SDK private download or signed delivery URL and a TTL.
2. Contract test: upload a small real image, create a signed URL, fetch it over HTTP, delete it. Commit.

**Task 5: Index script**
1. Write `scripts/pinecone-setup.ts` that checks if `sentinel-face` and `sentinel-reid` exist and creates them with dimension 512 and cosine metric when missing. Read the dimension from a constant `EMBEDDING_DIM` that Phase 34 must assert against the loaded model.
2. Run it twice; second run changes nothing. Commit.

**Task 6: Startup check**
1. Create `ConnectionsStatusService` that pings Mongo, Pinecone (describe index) and Cloudinary (a lightweight API call) at boot and logs a table.
2. Expose `getStatus()` for the Phase 04 readiness route. Commit and report.

**Addition (Task 1):** add `SITE_TIMEZONE` (IANA name) to the config schema, validate it with `Intl.DateTimeFormat`, and expose a `TimeService.toLocalDate(utc)` helper in `common/`. Document that every timestamp in Mongo, events and APIs is UTC.

**Structure update**
1. Base classes live in `backend/libs`: `BaseEntity` and `IRepository` in `libs/core/domain`, `BaseException`, `BaseMapper` and `BaseService` in `libs/core/application`, `BaseRepository` in `libs/infrastructure/database/base`.
2. Vendor adapters live under `libs/infrastructure/external/vector`, `.../storage`, `.../email`; configuration under `libs/configuration`.
3. Repositories return domain entities through a mapper (`toDomain`, `toPersistence`); Mongoose schemas stay in each module's `infrastructure/schemas`.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IRepository<T>`, `IVectorStore`, `IMediaStorage`. Base classes: `BaseEntity`, `BaseException`, `BaseRepository<T>`. Extends/implements: `PineconeAdapter implements IVectorStore`, `CloudinaryAdapter implements IMediaStorage`, `InfraError extends BaseException`.
- Injected: config and Mongoose models into repositories; adapters via tokens. Abstract: none in `BaseRepository` except the model injection point. Overridden: subclasses may override `defaultFilter()`.
- Polymorphism: a second vector store (for tests, or another vendor) can replace Pinecone through the token. Inheritance vs composition: repositories share identical CRUD and soft-delete rules, so inheritance is appropriate; adapters use composition over vendor SDK clients.

## Database responsibility (which store and why)
MongoDB for persistent data, Pinecone for vectors, Cloudinary for files. Redis is not touched in this phase. Each has one responsibility; Mongo is the source of truth.

## Implementation notes
- Wrap every vendor call in the adapter, catch vendor errors and throw `InfraError {code, vendor, retryable, cause}`. Retryable errors (timeouts, 429, 5xx) are what BullMQ retries.
- Pinecone upsert batches of 100 vectors; metadata values must be strings, numbers, booleans or string lists.
- Cloudinary: always `type: 'authenticated'`; signed URLs generated per request; folder naming `sentinel/{env}/...`.

## Data schema
No business collections. Config schema:
```ts
export const EnvSchema = z.object({
  MONGODB_URI: z.string().url(),
  PINECONE_API_KEY: z.string().min(10), PINECONE_INDEX_FACE: z.string(), PINECONE_INDEX_REID: z.string(),
  CLOUDINARY_CLOUD_NAME: z.string(), CLOUDINARY_API_KEY: z.string(), CLOUDINARY_API_SECRET: z.string(),
});
```

`SITE_TIMEZONE: z.string().default('UTC')` is added to the env schema. It is used only to format and group dates for display; it is never stored in data and changing it never alters stored values.

## Types and contracts
```ts
export interface VectorRecord { id: string; values: number[]; metadata: Record<string, string | number | boolean | string[]> }
export interface VectorMatch { id: string; score: number; metadata: VectorRecord['metadata'] }
export interface IVectorStore {
  ensureIndex(name: string, dim: number): Promise<void>;
  upsert(index: string, ns: string, records: VectorRecord[]): Promise<void>;
  query(index: string, ns: string, vector: number[], topK: number, filter?: object): Promise<VectorMatch[]>;
  fetch(index: string, ns: string, ids: string[]): Promise<VectorRecord[]>;
  deleteByIds(index: string, ns: string, ids: string[]): Promise<void>;
  deleteByFilter(index: string, ns: string, filter: object): Promise<void>;
}
export interface UploadResult { publicId: string; url: string; bytes: number; width?: number; height?: number }
export interface IMediaStorage {
  upload(data: Buffer, opts: { folder: string; resourceType?: 'image' | 'video' | 'raw' }): Promise<UploadResult>;
  delete(publicId: string): Promise<void>;
  signedUrl(publicId: string, ttlSec: number): string;
}
export class InfraError extends Error { constructor(public code: string, public vendor: string, public retryable: boolean, cause?: unknown) { super(code); } }
```

## Server changes
- `config/`, `database/`, `infra/vector/{vector-store.interface,pinecone.adapter}.ts`, `infra/storage/{media-storage.interface,cloudinary.adapter}.ts`, `common/errors/infra-error.ts`, CLI `infra:pinecone`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Adapter (Pinecone, Cloudinary), Repository (BaseRepository), DIP (tokens `VECTOR_STORE`, `MEDIA_STORAGE`), LSP (a second adapter such as S3 must pass the same contract tests), ISP (small interfaces).

## Acceptance criteria (all must be shown with real output)
- real round trips pass (vector upsert, query, delete in namespace test
- image upload, signed URL fetch, delete
- Mongo create, read, delete)
- a wrong URI fails fast with a readable error
- no vendor SDK is imported outside infra/

## Rollback
remove the modules; delete test indexes only if created by the script

## Docs to update
ENVIRONMENT, ARCHITECTURE (adapters), CODEMAP, DECISIONS (adapter ADR), DATA_MODEL (Pinecone indexes), PROGRESS, CHANGELOG, TESTING

## Do NOT
create business entities

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
