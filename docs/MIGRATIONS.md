# Migrations

Every MongoDB collection, index, TTL rule, and JSON schema validator is created and modified exclusively by versioned, reversible migrations. `MongooseModule` runs with `autoIndex: false` in all non-test environments.

## Naming scheme
- Baseline: `0001-baseline.ts`
- Feature migrations: `YYYYMMDD-HHMM-<kebab-description>.ts` (e.g. `20261128-1200-create-users-indexes.ts`), exported and registered in `backend/libs/infrastructure/database/migrations/index.ts` in chronological order.

## Rules
1. Any phase that adds or changes a MongoDB collection, index, TTL index, or collection validator MUST add a migration in the same phase.
2. Migrations MUST be idempotent (`createIndexSafe`, `createTtlIndex`, `ensureValidator`).
3. Every migration MUST implement `down(db)` to cleanly restore the previous state.
4. `migrate:up` acquires the Redis distributed lock `lock:migrate` (10-minute TTL) so concurrent deployments cannot run migrations simultaneously.
5. `migrate:drift` compares Mongoose schema-declared indexes against live database indexes and exits non-zero on any mismatch.

## Commands
- `pnpm --filter backend migrate:status` — list all migrations and their applied state
- `pnpm --filter backend migrate:up` — acquire `lock:migrate` and apply pending migrations
- `pnpm --filter backend migrate:down` — revert the most recent migration (or `down <steps>`)
- `pnpm --filter backend migrate:drift` — verify live MongoDB indexes match Mongoose schemas
