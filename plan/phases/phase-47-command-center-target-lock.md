# Phase 47: Command Center and target lock

**Part 7: Review and results** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A fast monitoring dashboard with the map on top and a target-lock view.

## Ready when (definition of ready)
- Phases 29, 43, 45, 46 done

## Updated in this version (latest decisions)
- Command Center shows the last known location of each priority case and the route layer with day filter.

## Architecture delta (what this phase changes in the system)
- Adds the analytics module and the Command Center with parallel slots.

## Features delivered
- Overview counts, priority cases, action queue, map layers, target-lock modal.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /analytics/overview`, `GET /cases/priority`, `GET /actions/queue`. Web: `/` with slots `@map`, `@stats`, `@actions`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `cache:analytics:overview` (TTL 15 s).

## Folder structure (files created or changed in this phase)
```text
backend/modules/analytics/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{get-overview.use-case.ts,get-priority-cases.use-case.ts,get-action-queue.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{analytics-object-cache.service,analytics-list-cache.service,analytics-cache.keys,analytics-cache.module}.ts  messaging/{publishers/analytics.publisher.ts,contracts/}  analytics-queue.module.ts
  presentation/    controllers/{analytics.controller.ts}  guards/  decorators/  dto/
  analytics.module.ts  analytics.tokens.ts
frontend/src/app/(dashboard)/{page,layout}.tsx  @map|@stats|@actions/{page,loading,error,default}.tsx  frontend/src/features/analytics/components/*  frontend/src/features/reviews/components/target-lock.tsx
```

## Task summary (each task ends with one commit)
1. GET /analytics/overview with Redis-cached short-TTL aggregates invalidated by events (open cases, pending reviews, online cameras, alerts today).
   - Commit: `feat(analytics): overview endpoint`
2. Command Center layout: map on top (cameras with status, sightings coloured by band, last-seen markers, pulsing marker and fly-to on a new sighting), then stat tiles, priority cases and an action queue (pending reviews, pending devices, failed evidence).
   - Commit: `feat(web): command center`
3. Map controls: filters (case, band, status, date range), layer toggles (cameras, FOV, sightings, route, topology), batched realtime updates, pulse on the last verified location and conditional fly-to.
   - Commit: `feat(web): map filters route layer and batched updates`
4. Target-lock view: reference photo beside the sighting camera's preview and the latest matched context frame with the matched box highlighted from candidate data; a live box overlay is a documented follow-up, not faked.
   - Commit: `feat(web): target lock view`

## Detailed instructions (do these in order)
**Task 1: Aggregates**
1. `OverviewService implements IOverviewProvider` using indexed counts; cache 15 s; invalidate on events. Commit.

**Task 2: Layout with parallel slots**
1. `app/(dashboard)/page.tsx` is the Command Center layout receiving slots `map`, `stats`, `actions`.
2. Create `@map`, `@stats`, `@actions` each with `page.tsx`, `loading.tsx`, `error.tsx`, `default.tsx`. Each slot fetches its own data so one slot failing does not break the others. Commit.

**Task 3: Map controls**
1. Filters and layer toggles; batch realtime updates in a 250 ms window; pulse marker and conditional fly-to. Commit.

**Task 4: Target lock**
1. Open as an intercepting modal from candidates: reference photo, preview tile and latest matched frame. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IOverviewProvider`. Base classes: `BaseService`; frontend `BaseMapLayer`. Implements: `OverviewService`.
- Injected: repositories and cache. Polymorphism: tiles are independent components.
- Inheritance vs composition: composition.
- **Layers and kit:** Overview (analytics) follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: counts via indexed queries. Redis: cached aggregates.

## Frontend rendering and component boundaries
- Strategy: server layout with three parallel slots; each slot is a server shell with a client island (map, tiles with live updates, action list).
- Slot files: page, loading (map placeholder, tile skeletons, list skeleton), error (retry), default (null).

## Implementation notes
- Aggregates cached 15 s in Redis and invalidated on relevant events; never compute counts by scanning large collections on each request (use indexed counts).
- Realtime updates are batched in a 250 ms window before touching the map to avoid layout thrash.
- Target-lock does not fake live boxes; it uses candidate data and clearly labels "Latest matched frame".

## Data schema
None new (aggregates are computed).

## Types and contracts
```ts
export interface OverviewDto { openCases: number; criticalCases: number; pendingReviews: number; onlineCameras: number; totalCameras: number; pendingDevices: number; alertsToday: number; failedEvidence: number }
export interface IOverviewProvider { overview(): Promise<OverviewDto> }
export interface TargetLockData { reference: ReferenceDto[]; candidate: CandidateDto; cameraId: Id; contextFrameUrl: string; box?: [number, number, number, number] }
```

## Server changes
- `analytics/{analytics.module,controller,overview.service,overview.cache-invalidator}.ts`; routes `GET /analytics/overview`, `GET /cases/priority`, `GET /actions/queue`.

## Client changes
- `app/(app)/layout.tsx` unchanged; `app/(app)/page.tsx` renders `{map, stats, actions}` slots.
- Slots: `@map/{page,loading,error,default}.tsx`, `@stats/...`, `@actions/...`, each fetching only its own data.
- Components: `components/dashboard/{stat-tile,priority-cases,action-queue,command-map,map-filters,layer-toggles}.tsx`, `components/review/target-lock.tsx` (opened through an intercepting modal route), hooks `useOverview`, `useActionQueue`.

## UI specification
- Layout: map across the top (about 45% of viewport height, min 320px, collapsible), then a 4-up stat tile row (Open cases, Pending reviews, Cameras online "12/14", Alerts today), then two columns: Priority cases (list of up to 5 with badges) and Action queue (grouped items: reviews, devices, failed evidence; each with a count and a link).
- Map overlays: filter chip row (case, band, time range) and a layer toggle button group (Cameras, FOV, Sightings, Journey, Topology). New sighting: a pulsing ring for 5 seconds and a toast "New possible match at {camera}" with a View action; the map flies there only if the user has not interacted for 10 seconds.
- Target-lock panel (opens in a sheet from a candidate): left reference photo, right the camera preview tile and the latest matched frame with the box outlined, caption "Latest matched frame, {time}".
- Stat tiles: 12px muted label, 28px value, tiny trend text; skeleton tiles while loading.

- Priority case rows show 'Last seen: Cam 2, 12 min ago' from the last verified sighting.

## SOLID and design patterns
- Observer (cache invalidation on events), Strategy (`IOverviewProvider`), SRP (tiles are independent components with their own hooks), OCP (add a tile without editing layout logic).

## Acceptance criteria (all must be shown with real output)
- dashboard counts equal database counts
- a new sighting updates the map in under 1 s
- 60 fps pan with 500 markers and live updates
- initial load LCP under 2.5 s

## Rollback
revert web changes; data and APIs remain

## Docs to update
API, ARCHITECTURE, CODEMAP, FEATURES, PERFORMANCE, PROGRESS, CHANGELOG, TESTING

## Do NOT
display stale or invented numbers

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
