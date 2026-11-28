# Phase 05b: Worker app, unit of work and transactional outbox

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Background work and event delivery run in a separate worker app, and every state change publishes its events through a transactional outbox so nothing is lost between the database write and the event.

## Ready when (definition of ready)
- Phases 03b, 04 and 05 done
- MongoDB Atlas with transactions available

## Architecture delta (what this phase changes in the system)
- Adds the worker app (processors, cron, consumers, outbox relay) and the transactional outbox with a unit of work.

## Features delivered
- Reliable event publishing after commit; background work isolated from the API.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None. Process: `worker:start`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `outbox`. Redis: queues, relay lock.

## Folder structure (files created or changed in this phase)
```text
backend/apps/worker/src/{main.ts,worker.module.ts,bootstrap/worker.bootstrap.ts}
backend/libs/infrastructure/database/transactions/{unit-of-work.interface,mongo.unit-of-work}.ts
backend/libs/infrastructure/messaging/outbox/{outbox.entity,outbox.repository,outbox.publisher,outbox.relay}.ts  dispatchers/{queue,kafka,domain-event}.dispatcher.ts
backend/libs/core/application/services/base-use-case.ts  backend/docker/worker.Dockerfile
```

## Task summary (each task ends with one commit)
1. Create the worker app (backend/apps/worker with main.ts, worker.module.ts and bootstrap/worker.bootstrap.ts) as a Nest application context that hosts processors, cron jobs, Kafka consumers and the outbox relay; add docker/worker.Dockerfile, the compose entry and scripts.
   - Commit: `feat(worker): worker app`
2. Add the unit of work (IUnitOfWork.run using a Mongo session and transaction; repositories accept the session) in libs/infrastructure/database/transactions.
   - Commit: `feat(db): unit of work`
3. Add the outbox: OutboxMessage entity, OutboxRepository and OutboxPublisher that writes inside the unit of work, with message state (pending, sent, failed), idempotency key and attempt counter.
   - Commit: `feat(outbox): outbox store and publisher`
4. Add the OutboxRelay in the worker: claim pending messages under a lock, dispatch by type to BullMQ, Kafka or the domain event bus, mark sent, retry with backoff, dead-letter after N attempts, export metrics.
   - Commit: `feat(outbox): relay in worker`
5. Add BaseUseCase<I,O> (template method: logging, optional unit of work, error mapping) and connect BasePublisher to the outbox.
   - Commit: `feat(core): base use case and outbox-aware publisher`
6. Test the guarantees with real services: a crash between write and publish still delivers, duplicate delivery is idempotent, the relay survives restarts, two workers never double-send.
   - Commit: `test(outbox): delivery guarantees`

## Detailed instructions (do these in order)
**Task 1: Worker app**
1. Create `backend/apps/worker/src/main.ts` using `NestFactory.createApplicationContext(WorkerModule)`; call `enableShutdownHooks()` and close queues and Kafka cleanly.
2. `WorkerModule` imports the shared libs (configuration, database, redis, cache, messaging) and, later, each feature's `<feature>-queue.module.ts` so processors register here instead of in the API.
3. Add `docker/worker.Dockerfile`, a compose service and scripts `worker:dev` and `worker:start`. Verify the worker starts without opening an HTTP port. Commit.

**Task 2: Unit of work**
1. Implement `MongoUnitOfWork.run(work)`: start a session, `withTransaction`, pass a `TxContext` carrying the session; abort on error.
2. Extend `BaseRepository` methods to accept an optional `TxContext` and use its session. Commit.

**Task 3: Outbox**
1. Create the `OutboxMessage` schema and the migration (indexes and TTL for sent rows).
2. `OutboxPublisher.add(msg, ctx)` inserts the row inside the same transaction as the business write.
3. `BasePublisher` (phase 05) now calls the outbox instead of publishing directly. Commit.

**Task 4: Relay**
1. `OutboxRelay` loops: claim a batch with `findOneAndUpdate` (pending and due), dispatch through the `IOutboxDispatcher` matching `type`, mark `sent`, or schedule a retry with exponential backoff.
2. After N attempts mark `failed` and raise an alert; reclaim stale `claimed` rows after a timeout; use the Redis lock only for leader tasks, not for each row.
3. Export metrics (pending count, age of the oldest pending message, failures). Commit.

**Task 5: BaseUseCase**
1. `BaseUseCase.execute(input)` logs start and end with the request id, optionally wraps `run` in the unit of work, maps unknown errors to `BaseException`, and records timing.
2. Add a small example use case in the tests only (not in production code). Commit.

**Task 6: Delivery tests**
1. Kill the API process after the commit and before publishing, then confirm the relay delivers exactly once downstream (with idempotent consumer).
2. Run two workers against one database; confirm no duplicate sends. Restart the worker mid-batch; confirm resume. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IUnitOfWork`, `IOutbox`, `IOutboxDispatcher`. Base classes: `BaseUseCase`, `BasePublisher`, `BaseRepository`.
- Extends/implements: `MongoUnitOfWork implements IUnitOfWork`; `QueueDispatcher`, `KafkaDispatcher`, `DomainEventDispatcher implement IOutboxDispatcher`.
- Injected: unit of work, outbox and dispatchers by token. Abstract: `BaseUseCase.run`. Polymorphism: the relay calls any dispatcher by type. Inheritance vs composition: use cases inherit the execution template; the relay composes dispatchers.

## Database responsibility (which store and why)
MongoDB: outbox rows (authoritative, short-lived). Redis: queues, leader lock. Kafka: destination for integration events.

## Implementation notes
- Delivery is at-least-once; consumers are idempotent (Redis `SET NX evt:{id}` plus unique indexes). Never claim exactly-once.
- The relay claims rows with `findOneAndUpdate` (state pending to claimed, `claimedBy`, `claimedAt`) so two workers never take the same row; stale claims are reclaimed after a timeout.
- Realtime events from the worker go through the Redis socket emitter (phase 22), not through HTTP.
- Transactions need a replica set; Atlas has one. Local compose must start a single-node replica set if you test locally.

## Data schema
```ts
@Schema({ timestamps: true })
export class OutboxMessage {
  @Prop({ required: true, unique: true }) messageId: string;            // idempotency key
  @Prop({ required: true, index: true }) type: string;                   // domain.event | queue.job | kafka.event
  @Prop({ required: true }) destination: string;                         // queue name, topic or event name
  @Prop({ type: Object, required: true }) payload: Record<string, unknown>;
  @Prop({ enum: ['pending', 'claimed', 'sent', 'failed'], default: 'pending', index: true }) state: string;
  @Prop({ default: 0 }) attempts: number; @Prop() nextAttemptAt?: Date; @Prop() claimedBy?: string; @Prop() claimedAt?: Date; @Prop() lastError?: string;
}
// indexes: { state: 1, nextAttemptAt: 1 }, { messageId: 1 } unique, TTL on sent rows (7 days)
```

## Types and contracts
```ts
export interface IUnitOfWork { run<T>(work: (ctx: TxContext) => Promise<T>): Promise<T> }
export interface IOutbox { add(msg: OutboxInput, ctx: TxContext): Promise<void> }
export interface IOutboxDispatcher { readonly type: string; dispatch(msg: OutboxMessage): Promise<void> }   // queue, kafka, domain event
export abstract class BaseUseCase<I, O> { protected abstract run(input: I, ctx: UseCaseContext): Promise<O>; execute(input: I): Promise<O> /* template */ }
```

## Server changes
- `backend/apps/worker/src/{main.ts,worker.module.ts,bootstrap/worker.bootstrap.ts}`, `backend/libs/infrastructure/database/transactions/{unit-of-work.interface,mongo.unit-of-work}.ts`, `backend/libs/infrastructure/messaging/outbox/{outbox.entity,outbox.repository,outbox.publisher,outbox.relay,dispatchers/*}.ts`, `backend/libs/core/application/services/base-use-case.ts`, `backend/docker/worker.Dockerfile`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Outbox, Unit of Work, Template Method (`BaseUseCase`), Strategy (dispatchers per destination type), Command (relay run), SRP, DIP (use cases depend on `IUnitOfWork` and `IOutbox`).

## Acceptance criteria (all must be shown with real output)
- killing the API after the database commit and before publishing still results in exactly one processed event downstream
- the relay resumes after a restart
- two worker instances do not send a message twice
- a message that keeps failing ends in the failed state with an alert

## Rollback
switch publishers back to direct publishing through a config flag; outbox rows remain for inspection

## Docs to update
ARCHITECTURE (worker and outbox), DATA_MODEL (outbox), EVENTS (delivery guarantees), RUNBOOK (worker, relay), ENVIRONMENT, CODEMAP, DECISIONS, PROGRESS, CHANGELOG, TESTING

## Do NOT
publish events directly from use cases after commit without the outbox, or run processors inside the API app

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
