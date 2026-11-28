# Phase 48: API performance

**Part 8: Speed and UX quality** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Make the API fast and predictable under load.

## Ready when (definition of ready)
- Phases 09 and 47 done
- a database with realistic volumes (generated from real schemas, not fake product data)

## Architecture delta (what this phase changes in the system)
- Adds keyset pagination to `BaseRepository`, ETag interceptor and load tests.

## Features delivered
- Faster list endpoints and documented measurements.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- All list routes gain `cursor` and `limit`.

## Entities and data (Mongo, Redis, Pinecone, files)
- New compound indexes through migrations.

## Folder structure (files created or changed in this phase)
```text
backend/libs/common/pagination/{cursor,keyset.paginator}.ts  backend/libs/common/http/etag.interceptor.ts  backend/libs/infrastructure/database/migrations/00xx-perf-indexes.ts  tests/load/*.js
```

## Task summary (each task ends with one commit)
1. Slow-query audit: run explain on every list and filter query, add or fix indexes, remove N+1 patterns, use projections.
   - Commit: `perf(api): indexes and query fixes`
2. Keyset pagination for large collections (candidates, audit, notifications) and enforced maximum page sizes.
   - Commit: `perf(api): keyset pagination`
3. Caching strategy for hot reads (cameras, topology, thresholds, overview) with ETag and Redis, each with explicit invalidation tests.
   - Commit: `perf(api): caching and etags`
4. k6 load tests for login, list, map, candidate and review endpoints at the target concurrency; record p50, p95, p99 and error rate.
   - Commit: `perf(api): load tests`
5. Connection pool and Kafka and Redis client tuning from findings; move any remaining non-urgent writes to queues.
   - Commit: `perf(api): pool tuning and background writes`

## Detailed instructions (do these in order)
**Task 1: Query audit**
1. For every list query run `explain('executionStats')`, record `totalDocsExamined` vs `nReturned`, add indexes through migrations, remove collection scans. Commit.

**Task 2: Keyset pagination**
1. Implement the cursor helper and update list endpoints; enforce maximum page size. Commit.

**Task 3: Caching**
1. Add ETag interceptor and Redis caching for hot reads with invalidation tests. Commit.

**Task 4: Load tests**
1. Write k6 scripts per budgeted route, run at target concurrency and record the results in PERFORMANCE.md. Commit.

**Task 5: Tuning**
1. Adjust pools and move leftover non-urgent writes to queues. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IPaginator`. Base classes: `BaseRepository` gains `findPage(cursor, limit)`. Implements: `KeysetPaginator`.
- Polymorphism: paginator per sort order. Inheritance: all repositories inherit `findPage`.

## Database responsibility (which store and why)
MongoDB indexes and queries; Redis cache. Document which endpoints are cached and TTLs.

## Implementation notes
- Run `explain("executionStats")` for every list query with realistic volumes; target `totalDocsExamined` close to `nReturned`. Remove any collection scan.
- Keyset pagination cursor: base64 of `{ts, _id}` of the last item; query `(ts, _id) < cursor` with a compound index `{ ts: -1, _id: -1 }`.
- ETag: weak ETag from `updatedAt` max and count for list endpoints; `If-None-Match` returns 304.

## Data schema
Index changes only, recorded in DATA_MODEL: e.g. `candidates { status:1, band:-1, ts:-1, _id:-1 }`, `notifications { userId:1, createdAt:-1, _id:-1 }`, `audit_ledger { ts:-1, seq:-1 }`.

## Types and contracts
```ts
export interface Cursor { ts: number; id: Id }
export const encodeCursor = (c: Cursor): string => Buffer.from(JSON.stringify(c)).toString('base64url');
export interface PerfBudget { route: string; p95Ms: number; rps: number }
```

## Server changes
- `common/pagination/{cursor,keyset.paginator}.ts`, `common/http/etag.interceptor.ts`, k6 scripts in `tests/load/*.js`, Mongo and Redis pool settings in config.

## Client changes
- Infinite lists switch to cursor pagination (`useInfiniteQuery`); queries use ETag via the browser cache.

## UI specification
- Lists show "Load more" or auto-load on scroll with a bottom skeleton; counts show "1,240+" when totals are not computed.

## SOLID and design patterns
- Strategy (paginator per sort order), Decorator/Interceptor (ETag), SRP, OCP.

## Acceptance criteria (all must be shown with real output)
- all listed endpoints meet API p95 under 300 ms at target load
- no query without an index in the audit
- error rate under 0.1%

## Rollback
revert tuning; indexes can be dropped safely

## Docs to update
PERFORMANCE (results), DATA_MODEL (indexes), API, TESTING, DECISIONS, PROGRESS, CHANGELOG

## Do NOT
optimise without measuring first

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
