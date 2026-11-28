# Phase 05: Redis cache and BullMQ foundation

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Reusable cache, lock and queue framework so later features run background work safely.

## Ready when (definition of ready)
- Phases 02 and 04 done

## Updated in this version (latest decisions)
- Adds the base cache hierarchy (BaseCacheService, BaseObjectCacheService, BaseListCacheService), BasePublisher and BaseProcessor under `backend/libs/infrastructure`.

## Architecture delta (what this phase changes in the system)
- Adds Redis-backed infrastructure and the reusable base classes every module will extend: `BaseObjectCache`, `BaseListCache`, `BasePublisher`, `BaseProcessor`, plus cache, lock, queues and write-behind buffer.

## Features delivered
- Cache-aside with stampede protection, O(1) list invalidation by version counter, distributed lock, queue factory with retries, template-method processors and publishers, write-behind buffer.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis keys: `cache:{module}:{entity}:{id}`, `cache:{module}:list:ver`, `cache:{module}:list:v{n}:{hash}`, `lock:{name}`, `buf:{name}`, BullMQ `bull:{queue}:*`. Queues: email, enroll-reference, evidence-store, audit-write, feedback, report-pdf, notification-fanout, watchlist-sync, db-flush, cleanup.

## Folder structure (files created or changed in this phase)
```text
backend/libs/infrastructure/redis/{redis.module,redis.service,redis.constants,redis.config,redis.health}.ts
backend/libs/infrastructure/cache/{interfaces/cache-service.interface.ts,base/{base-cache,base-object-cache,base-list-cache}.service.ts,strategies/,decorators/,constants/cache-keys.ts,utils/,cache.module.ts}
backend/libs/infrastructure/messaging/{queue/{queue.factory,queue-names}.ts,publishers/{publisher.interface,base.publisher}.ts,processors/base.processor.ts,write-behind.buffer.ts,messaging.module.ts}
```

## Task summary (each task ends with one commit)
1. RedisModule with an ioredis provider (REDIS_CLIENT), reconnect strategy, lifecycle close; switch the Phase 04 Redis health check to it.
   - Commit: `feat(api): redis module`
2. ICache (get, set with ttl, del, remember, delByPrefix, incr, setNx) with RedisCache and the single CacheKeys builder; plus the module base classes BaseObjectCache (cache-aside by id with stampede protection) and BaseListCache (versioned list keys, O(1) invalidation) that every module extends.
   - Commit: `feat(api): cache service, key builder and base caches`
3. ILock (acquire with SET NX PX and token check, release) for cron and singleton work.
   - Commit: `feat(api): redis lock`
4. QueueFactory (Factory pattern) creating BullMQ queues from QUEUE_NAMES: email, enroll-reference, evidence-store, audit-write, feedback, report-pdf, notification-fanout, watchlist-sync, db-flush, cleanup. Defaults: attempts, exponential backoff, keep last 1000 completed and 5000 failed.
   - Commit: `feat(api): queue factory`
5. BaseProcessor (Template Method: logging, timing, retries, final-failure hook) and BasePublisher (Template Method: validate, add envelope, emit domain event, optionally Kafka and realtime).
   - Commit: `feat(api): base processor and base publisher`
6. WriteBehindBuffer: accumulate updates in a Redis hash, drain(handler) for later db-flush.
   - Commit: `feat(api): write-behind buffer`

## Detailed instructions (do these in order)
**Task 1: Redis module**
1. Install `ioredis`. Provide `REDIS_CLIENT` with `retryStrategy`, `maxRetriesPerRequest: null` where BullMQ needs it, and `lazyConnect` false.
2. Close the client in `onModuleDestroy`. Switch the readiness probe to ping through this client. Commit.

**Task 2: Cache**
1. Define `ICache`. Implement `RedisCache` that JSON-serialises values and stores TTLs.
2. Write `CacheKeys` as pure functions (e.g. `camera: (id) => \`cache:camera:${id}\``) and list each key in the cache table (what, why, TTL, invalidation).
3. Implement `remember()` with a short lock so concurrent callers share one loader call. Test with 50 concurrent calls. Commit.

**Task 3: Lock**
1. Implement `RedisLock` using `SET key token NX PX ttl`; release with a Lua script comparing the token; `extend` likewise.
2. Test: two clients, one wins; expiry frees the lock. Commit.

**Task 4: Queue factory**
1. Define `QUEUE_NAMES`. `QueueFactory.create(name)` builds a BullMQ `Queue` with default job options (attempts 5, exponential backoff 2 s, `removeOnComplete` keep 1000, `removeOnFail` keep 5000).
2. Register the queues as providers. Commit.

**Task 5: BaseProcessor**
1. Write abstract `BaseProcessor<T>` extending BullMQ `WorkerHost` (or wrapping a Worker) with a final `process(job)` that logs start and end with job id and duration, calls abstract `handle(job)`, and routes final failures to `onFinalFailure(job, err)`.
2. Test with a throwaway processor failing twice. Commit.

**Task 6: Write-behind buffer**
1. Implement `WriteBehindBuffer` over a Redis hash with `add(field, delta|value)` and `drain(handler)` that atomically `RENAME`s the key to a processing key, passes entries to the handler and deletes it after success.
2. Test 100 increments drain as one update and a crash during drain keeps the data. Commit and report.

**Additions for the module base classes (do these inside Tasks 2 and 5)**
1. `BaseObjectCache<T>`: abstract `namespace` and `ttlSec`; `get`, `set`, `getOrLoad` (uses `ICache.remember`), `invalidate`, optional `serialize` and `deserialize`. Keys come only through `CacheKeys`.
2. `BaseListCache<T, F>`: key `cache:{ns}:list:v{n}:{hash(filter)}`, where `n` is read from `cache:{ns}:list:ver`; `getOrLoad(filter, loader)` and `invalidateAll()` which only increments the version counter. Hash the filter with a stable JSON (sorted keys).
3. `BasePublisher<TEvent>`: abstract `eventName`, `toPayload`, `channels()`; `publish()` validates against the event schema, adds `{eventId, schemaVersion, ts, requestId}`, emits the domain event through the event emitter and optionally Kafka (`IEventPublisher`) and realtime (`IRealtimePublisher`).
4. Contract tests: write one test suite per base class that runs against a trivial concrete subclass using real Redis (stampede test with 50 concurrent loads, list invalidation by version bump, publisher envelope and schema failure).

**Structure update**
1. Redis lives in `libs/infrastructure/redis`; caches in `libs/infrastructure/cache` with the hierarchy `BaseCacheService` then `BaseObjectCacheService` and `BaseListCacheService`, each feature extending one of the two.
2. Queue factory, `BasePublisher` and `BaseProcessor` live in `libs/infrastructure/messaging`. Processors register in the worker app (phase 05b), not in the API.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ICache`, `ILock`, `IWriteBehindBuffer`. Base classes: `BaseProcessor<T>`.
- Extends/implements: `RedisCache implements ICache`, `RedisLock implements ILock`. Abstract: `BaseProcessor.handle`. Overridden: `onFinalFailure` optionally.
- Polymorphism: `InMemoryCache` may exist only for isolated unit tests, never as a production fallback. Inheritance vs composition: `BaseProcessor` shares a fixed lifecycle (Template Method); cache, lock and buffer compose the Redis client.

## Database responsibility (which store and why)
Redis: cache (TTL per key), locks, queues, write-behind buffers. Mongo is not used here. Documented in the cache table so nothing is cached without a reason.

## Implementation notes
- Key naming lives only in `CacheKeys`; never build key strings inline. Example: `CacheKeys.camera(id) -> cache:camera:{id}`.
- Lock release must compare a random token so one worker cannot release another's lock (Lua script).
- Queues: use `jobId` for idempotency where a duplicate trigger is possible.

## Data schema
Redis key catalogue created in this phase (add to DATA_MODEL):
```text
cache:*            JSON, TTL per use
lock:{name}        random token, PX ttl
buf:{name}         hash, write-behind buffer
bull:{queue}:*     BullMQ internals
```

## Types and contracts
```ts
export interface ICache { get<T>(k: string): Promise<T | null>; set<T>(k: string, v: T, ttlSec?: number): Promise<void>; del(...k: string[]): Promise<void>;
  remember<T>(k: string, ttlSec: number, load: () => Promise<T>): Promise<T>; delByPrefix(p: string): Promise<number>; incr(k: string, by?: number, ttlSec?: number): Promise<number>; setNx(k: string, v: string, ttlSec: number): Promise<boolean> }
export interface ILock { acquire(name: string, ttlMs: number): Promise<LockHandle | null> }
export interface LockHandle { release(): Promise<void>; extend(ttlMs: number): Promise<boolean> }
export const QUEUE_NAMES = { email: 'email', enroll: 'enroll-reference', evidence: 'evidence-store', audit: 'audit-write', feedback: 'feedback', report: 'report-pdf', fanout: 'notification-fanout', watchlist: 'watchlist-sync', flush: 'db-flush', cleanup: 'cleanup' } as const;
```

## Server changes
- `infra/redis/{redis.module,redis.cache,redis.lock,cache-keys}.ts`, `queues/{queue.factory,base.processor,write-behind.buffer}.ts`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Factory (QueueFactory), Template Method (BaseProcessor: `handle` abstract, logging and failure handling fixed), DIP (`ICache`, `ILock` tokens), SRP (cache, lock, buffer separate).

## Acceptance criteria (all must be shown with real output)
- against real Redis: remember() calls its loader once under 50 concurrent callers
- two clients cannot hold the same lock
- a job that fails twice then succeeds shows 3 attempts with backoff
- 100 increments drain as one update

## Rollback
revert branch; flush the test Redis DB

## Docs to update
CODEMAP, DATA_MODEL (key patterns), EVENTS (queues), ARCHITECTURE, DECISIONS (write-behind), PROGRESS, CHANGELOG, TESTING

## Do NOT
implement real jobs

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
