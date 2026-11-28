# Phase 43: Alerts and notifications

**Part 7: Review and results** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
The right people learn about a candidate quickly, without leaking personal data.

## Ready when (definition of ready)
- Phases 18, 22, 42 done
- Brevo sender

## Updated in this version (latest decisions)
- Two alert kinds: informational ('auto-verified sighting') and action-required ('please verify', with reason codes). Reminders and escalation are handled by phase 42c and the jobs in phase 52.

## Architecture delta (what this phase changes in the system)
- Adds the alerts module with pluggable channels.

## Features delivered
- In-app and email alerts with throttling, unread counts, live bell.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /alerts`, `PATCH /alerts/:id/read`, `PATCH /alerts/read-all`. Queue: `notification-fanout`. Socket: `alert.new`. Web: `/alerts`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `notifications` (TTL). Redis `mailthrottle:{caseId}:{userId}`, `cache:alerts:unread:{userId}`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/alerts/
  domain/          entities/{notification.entity.ts}  value-objects/  events/  interfaces/{notification-repository.interface.ts}  enums/
  application/     use-cases/{fanout-alert.use-case.ts,list-alerts.use-case.ts,mark-alert-read.use-case.ts,mark-all-alerts-read.use-case.ts}  services/  dto/  mappers/{notification.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{notification.repository.ts}  schemas/{notification.schema.ts}  cache/{alerts-object-cache.service,alerts-list-cache.service,alerts-cache.keys,alerts-cache.module}.ts  messaging/{publishers/alerts.publisher.ts,processors/{fanout.processor.ts},contracts/}  alerts-queue.module.ts
                   websocket/{alerts.gateway,alerts.socket.service,alerts.socket.publisher,alerts.socket.events,alerts.socket.module}.ts
  presentation/    controllers/{alerts.controller.ts}  guards/  decorators/  dto/
  alerts.module.ts  alerts.tokens.ts
  (infrastructure/adapters/{in-app,email}.channel.ts)
frontend/src/app/(dashboard)/alerts/  frontend/src/features/alerts/components/{alert-list,alert-item,notification-bell}.tsx
```

## Task summary (each task ends with one commit)
1. Notification entity and the notification-fanout job creating in-app alerts for eligible users; emit alert.new, candidate.created and camera.sighting over sockets.
   - Commit: `feat(alerts): fanout and sockets`
2. Email through the email queue containing only case number, camera name, time, band and a login link (no photo, no name); throttle to one email per case per 10 minutes with a Redis key.
   - Commit: `feat(alerts): email with throttle`
3. Alerts API: list, mark read, read all.
   - Commit: `feat(alerts): alerts routes`
4. Alerts inbox page and notification bell with live count; high-band alerts are visually distinct without colour only.
   - Commit: `feat(web): inbox and bell`

## Detailed instructions (do these in order)
**Task 1: Entity and fanout**
1. Notification schema and migration with a TTL index (180 days). `FanoutProcessor` asks `IRecipientPolicy`, then sends through channels. Commit.

**Task 2: Email**
1. `EmailChannel` builds a minimal message (case number, camera, time, band, login link) and enqueues; throttle with `mailthrottle:{caseId}:{userId}`. Commit.

**Task 3: Routes**
1. List (cursor), mark read, read all; ownership checked. Commit.

**Task 4: UI**
1. Bell with count and dropdown, alerts page, live updates by socket, live-region announcements. Test latency with a real candidate. Commit and report.

**Additions**
1. `Notification` gains `severity` (info, action) and `actionRequired` and `sightingId`.
2. Messages: info 'Seen on Cam 2, 12 min after Cam 1 (ML-verified)'; action 'Please verify a possible sighting on Cam 2' with reason chips.
3. Email never contains names or photos; action emails state only case number, camera, time and that verification is needed.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `INotificationChannel`, `IRecipientPolicy`. Base classes: `BaseProcessor`. Implements: `InAppChannel`, `EmailChannel`.
- Injected: channels array (multi-provider). Polymorphism: processor loops over channels uniformly. Inheritance vs composition: channels composed; processor inherits lifecycle.
- **Layers and kit:** Alert follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: notifications (with TTL). Redis: email throttle and unread counts cache (TTL 30 s, invalidated on read). No Pinecone.

## Frontend rendering and component boundaries
- Alerts page: server shell and client list. Bell: client island in the topbar. Files: `loading.tsx`, `error.tsx`.

## Implementation notes
- Recipients: users with `alerts:read` who are investigators or reviewers; optionally scoped per case later. Compute recipients in one `RecipientPolicy` class.
- Email throttle key `mailthrottle:{caseId}:{userId}` TTL 600 s so bursts send one email.
- Email body contains no names or photos: case number, camera name, time, band, login link.

## Data schema
```ts
@Schema({ timestamps: true })
export class Notification {
  @Prop({ required: true, index: true }) userId: string;
  @Prop({ enum: ['candidate', 'device', 'system'], required: true }) type: string;
  @Prop() title: string; @Prop() body?: string; @Prop() caseId?: string; @Prop() candidateId?: string; @Prop() readAt?: Date;
}
// indexes: { userId: 1, readAt: 1, createdAt: -1 }
```

## Types and contracts
```ts
export interface AlertDto { id: Id; type: 'candidate' | 'device' | 'system'; title: string; body?: string; caseId?: Id; candidateId?: Id; readAt?: IsoDate; createdAt: IsoDate }
export interface IRecipientPolicy { recipientsFor(candidate: CandidateDto): Promise<UserContext[]> }
export interface INotificationChannel { send(user: UserContext, n: AlertDto): Promise<void> }   // InApp, Email
```

## Server changes
- `alerts/{alerts.module,controller,service,repository,fanout.processor,recipient.policy,channels/{in-app,email}.channel}.ts`; routes `GET /alerts`, `PATCH /alerts/:id/read`, `PATCH /alerts/read-all`.

## Client changes
- `app/(dashboard)/alerts/page.tsx`, `frontend/src/features/alerts/components/{alert-list,alert-item,notification-bell}.tsx`, `frontend/src/features/alerts/hooks/{use-alerts,use-unread-count}.ts`.

## UI specification
- Bell in the topbar with a numeric badge (max "99+"); dropdown shows the latest 5 with "View all". New alert arrives with a 150 ms fade and a polite live-region announcement.
- Alerts page: filter segmented (All, Unread), list items with icon, title, one-line body, relative time, unread marker as a left 2px bar plus bold title; "Mark all as read" button top-right; clicking an item opens the related review page and marks it read.

- Alert items for action-required sightings show a coral dot with text 'Needs your decision' and open the verify screen; informational items show a muted dot and open the sighting.

## SOLID and design patterns
- Strategy (`INotificationChannel` implementations), Observer (CandidateCreated triggers fanout), Template Method (processor), SRP (recipient policy separate), OCP (add SMS later).

## Acceptance criteria (all must be shown with real output)
- a real candidate reaches the inbox in under 2 s after persistence and the email arrives with no personal data
- throttle holds under a burst
- capture-to-alert p95 at most 5 s on the test rig

## Rollback
disable fanout; candidates still persist

## Docs to update
API, EVENTS, SECURITY, DATA_MODEL, CODEMAP, FEATURES, PERFORMANCE, PROGRESS, CHANGELOG, TESTING

## Do NOT
build the review UI

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
