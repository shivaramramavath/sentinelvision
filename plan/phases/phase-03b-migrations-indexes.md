# Phase 03b: Migrations and index management

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Every MongoDB collection, index and TTL rule is created by versioned, reversible scripts, never by hand or by accident at runtime.

## Ready when (definition of ready)
- Phase 03 done
- a MongoDB Atlas database for tests separate from development

## Architecture delta (what this phase changes in the system)
- Adds versioned migrations as the only way to create collections, indexes and TTL rules.

## Features delivered
- migrate up/down/status, drift check, migration lock, CI verification.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None. CLI: `migrate:up`, `migrate:down`, `migrate:status`, `migrate:drift`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo: `migrations`. Redis: `lock:migrate`.

## Folder structure (files created or changed in this phase)
```text
backend/libs/infrastructure/database/migrations/  0001-baseline.ts
backend/libs/infrastructure/database/ migration.runner.ts  migration.helpers.ts
backend/scripts/ migrate.ts  index-drift-check.ts
docs/MIGRATIONS.md
```

## Task summary (each task ends with one commit)
1. Choose and configure a migration tool (migrate-mongo or umzug) with scripts in backend/libs/infrastructure/database/migrations, a migrations collection that records applied versions, and CLI commands migrate:up, migrate:down and migrate:status.
   - Commit: `chore(api): add migration tool`
2. Write the baseline migration and the conventions: every later phase that adds a collection also adds one migration that creates its indexes, TTL indexes and validators; migrations are idempotent and have a down step.
   - Commit: `feat(api): baseline migration and conventions`
3. Add helpers createIndexSafe, createTtlIndex and ensureValidator so migrations are short and consistent.
   - Commit: `feat(api): migration helpers`
4. Add a drift check script that compares each Mongoose schema's declared indexes with the real indexes in the database and fails on any difference.
   - Commit: `test(api): index drift check`
5. Protect releases: migrate:up takes a Redis lock so two deployers cannot migrate at once, and exits non-zero on failure.
   - Commit: `feat(api): migration lock`
6. Wire migrate:up, migrate:down and the drift check into CI against a clean database.
   - Commit: `ci: run migrations in pipeline`

## Detailed instructions (do these in order)
**Task 1: Migration tool**
1. Install `migrate-mongo` (or `umzug` with a Mongo storage adapter). Create `backend/libs/infrastructure/database/migrations/` and a config that reads the Mongo URI from `AppConfig`.
2. Add scripts `migrate:up`, `migrate:down`, `migrate:status`. Confirm `migrate:status` lists nothing applied on a fresh test database.
3. Commit.

**Task 2: Baseline and conventions**
1. Write the baseline migration that creates the `migrations` bookkeeping and sets collection validators where used.
2. Write `docs/MIGRATIONS.md`: naming scheme, the rule that a phase adding a collection adds a migration for its indexes, and that `down` must restore the previous state.
3. Commit.

**Task 3: Helpers**
1. Implement `createIndexSafe(coll, spec, opts)` (skips if an identical index exists), `createTtlIndex(coll, field, seconds)` and `ensureValidator(coll, schema)`.
2. Unit-test them against a real test database. Commit.

**Task 4: Drift check**
1. Script loads every Mongoose schema, calls `schema.indexes()`, calls `listIndexes()` on the collection, and compares normalised specs (keys, unique, TTL, partial filter).
2. Exit code 1 and a readable diff on any mismatch. Commit.

**Task 5: Release lock**
1. Wrap `migrate:up` with the Redis lock `lock:migrate` (TTL 10 minutes). If the lock is held, wait or fail clearly.
2. Test by starting two runs at once; each migration must apply once. Commit.

**Task 6: CI**
1. Add a CI step: start a clean Mongo service, run `migrate:up`, `migrate:status`, the drift check, then `migrate:down` all the way, and verify the database is empty. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `Migration`, `IMigrationRunner`. Base classes: none required (migrations are plain command objects). Implements: `MongoMigrationRunner implements IMigrationRunner`.
- Injected: `Db` handle and the lock service. Abstract/overridden: none. Polymorphism: any runner implementation (migrate-mongo or umzug) satisfies `IMigrationRunner`. Inheritance vs composition: composition, because migrations do not share behaviour beyond helper functions.

## Database responsibility (which store and why)
MongoDB only (schema evolution). Redis used for the migration lock. Reason: controlled, auditable schema changes.

## Implementation notes
- Set Mongoose `autoIndex: false` in all non-test environments so indexes are created only by migrations.
- Each migration file exports `up(db)` and `down(db)`; names are timestamped (`20261120-1030-create-users-indexes.ts`).

## Data schema
Collection `migrations`: `{ name: string, appliedAt: Date, checksum: string }` with a unique index on `name`.

## Types and contracts
```ts
export interface Migration { name: string; up(db: Db): Promise<void>; down(db: Db): Promise<void> }
export interface IMigrationRunner { up(): Promise<string[]>; down(steps?: number): Promise<string[]>; status(): Promise<{ name: string; applied: boolean }[]> }
```

## Server changes
`migrations/*.ts`, `database/migration.runner.ts`, `database/migration.helpers.ts`, scripts `migrate:up|down|status|drift`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Command (each migration), Template Method (runner), SRP (helpers separate), DIP (runner depends on `Db` abstraction).

## Acceptance criteria (all must be shown with real output)
- migrate:up on an empty database then migrate:down returns it to empty
- the drift check fails when an index is added by hand
- two simultaneous migrate:up runs apply each migration once

## Rollback
migrate:down to the previous version

## Docs to update
DATA_MODEL (index and TTL table), RUNBOOK (migration commands), ENVIRONMENT, CODEMAP, DECISIONS (why a migration tool), PROGRESS, CHANGELOG, TESTING

## Do NOT
change indexes through Mongoose autoIndex in production (set autoIndex off)

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
