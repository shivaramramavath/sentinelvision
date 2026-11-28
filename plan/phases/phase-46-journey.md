# Phase 46: Journey reconstruction

**Part 7: Review and results** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Rebuild the likely path across cameras from confirmed sightings.

## Ready when (definition of ready)
- Phases 38 and 45 done

## Updated in this version (latest decisions)
- Journeys are split into day segments (gap larger than `segmentGapHours` or a local date change); the route uses confirmed and ml_verified sightings, with unverified ones shown tentatively.

## Architecture delta (what this phase changes in the system)
- Adds journeys with a k-best Viterbi strategy and debounced recompute.

## Features delivered
- Best path and alternatives per case, tracking page with playback.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /cases/:id/journey`. Socket: `journey.updated`. Web: `/tracking/[caseId]`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `journeys`. Redis `cache:journeys:*`, delayed job `journey:{caseId}`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/journeys/
  domain/          entities/{journey.entity.ts}  value-objects/  events/  interfaces/{journey-repository.interface.ts}  enums/
  application/     use-cases/{compute-journey.use-case.ts,get-journey.use-case.ts}  services/  dto/  mappers/{journey.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{journey.repository.ts}  schemas/{journey.schema.ts}  cache/{journeys-object-cache.service,journeys-list-cache.service,journeys-cache.keys,journeys-cache.module}.ts  messaging/{publishers/journeys.publisher.ts,processors/{journey.processor.ts},contracts/}  journeys-queue.module.ts
                   websocket/{journeys.gateway,journeys.socket.service,journeys.socket.publisher,journeys.socket.events,journeys.socket.module}.ts
  presentation/    controllers/{journeys.controller.ts}  guards/  decorators/  dto/
  journeys.module.ts  journeys.tokens.ts
  (application/services/viterbi.strategy.ts)
frontend/src/app/(dashboard)/tracking/[caseId]/  frontend/src/features/journeys/components/{journey-map,journey-timeline,route-switcher,playback-controls}.tsx
```

## Task summary (each task ends with one commit)
1. Strategy: ViterbiJourney over sightings in corrected UTC order with edge score psi = appearance similarity * gap-aware plausibility, k-best paths; a segmenter splits paths where the gap exceeds the segment gap setting.
   - Commit: `feat(journeys): viterbi with day segments`
2. Journey entity and a debounced BullMQ job per case (jobId per case, delay a few seconds) listening to CandidateConfirmed; emit journey.updated.
   - Commit: `feat(journeys): service and debounced job`
3. GET /cases/:id/journey.
   - Commit: `feat(journeys): journey endpoint`
4. /tracking/[caseId]: numbered sightings joined by lines (best solid, alternatives dashed), timeline, route switcher and playback animation.
   - Commit: `feat(web): tracking page`

## Detailed instructions (do these in order)
**Task 1: Strategy**
1. `ViterbiJourney implements IJourneyStrategy` with k-best; pure functions with unit tests on hand-computed graphs. Commit.

**Task 2: Service and job**
1. `JourneyProcessor` with delayed jobId per case; on `CandidateConfirmed` replace the delayed job; compute and save. Commit.

**Task 3: Endpoint**
1. `GET /cases/:id/journey` maps steps to camera names and coordinates. Commit.

**Task 4: Page**
1. Build the tracking page with map, timeline, route switcher and playback. Test with a real walk. Commit and report.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IJourneyStrategy`. Base classes: `BaseProcessor`. Implements: `ViterbiJourney`.
- Injected: strategy and plausibility function. Polymorphism: alternative strategies.
- Inheritance vs composition: composition.
- **Layers and kit:** Journey follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB: journeys. Redis: queue delay and cache. Pinecone: none.

## Frontend rendering and component boundaries
- Tracking page: server shell with client map and timeline islands. Files: `loading.tsx` (map and list skeleton), `error.tsx`, `not-found.tsx`.

## Implementation notes
- Nodes: confirmed (or high-band) sightings sorted by corrected time (`ts + offset`). Edge `psi(i,j) = max(eps, appearance_ij) * max(eps, plausibility_ij)`; use log with `eps = 1e-6`.
- k-best Viterbi: keep the K=3 best partial paths per node; return distinct sequences.
- Debounce key `journey:{caseId}` with a 5 s delay; subsequent triggers replace the delayed job.

## Data schema
```ts
@Schema({ timestamps: true })
export class Journey { @Prop({ unique: true }) caseId: string; @Prop({ type: Object }) best: JourneyPath; @Prop({ type: [Object] }) alternatives: JourneyPath[]; @Prop() computedAt: Date }
export interface JourneyPath { score: number; sightings: { candidateId: string; cameraId: string; ts: Date }[] }
```

`JourneyPath` gains `segments: { start: Date; end: Date; sightingIds: string[]; dayLabel: string }[]`; each step carries `status` (confirmed, ml_verified, unverified) and `method`.

## Types and contracts
```ts
export interface JourneyDto { caseId: Id; best: JourneyPathDto; alternatives: JourneyPathDto[]; computedAt: IsoDate }
export interface JourneyPathDto { score: number; steps: { candidateId: Id; cameraId: Id; cameraName: string; lat: number; lng: number; ts: IsoDate; band: Band }[] }
export interface IJourneyStrategy { compute(nodes: SightingNode[], edgeScore: (a: SightingNode, b: SightingNode) => number, k: number): JourneyPath[] }
```

## Server changes
- `journeys/{journeys.module,controller,service,repository,viterbi.strategy,journey.processor,journey.listener}.ts`; route `GET /cases/:id/journey`; the plausibility function is shared via an exported TypeScript implementation that mirrors the ML formula (tested with the same vectors).

## Client changes
- `app/(dashboard)/tracking/[caseId]/page.tsx`, `frontend/src/features/journeys/components/{journey-map,journey-timeline,route-switcher,playback-controls}.tsx`, hook `useJourney`.

## UI specification
- Page layout: map (left or top on mobile) and timeline (right or below). Best path drawn as a solid 3px black line with numbered markers; alternatives dashed grey; selecting an alternative in the route switcher highlights it.
- Timeline items: step number, camera name, time, band, thumbnail; clicking flies the map to the camera. Playback controls (play, pause, speed 1x/2x/4x, scrubber) animate a marker along the path.
- Plausibility notes shown as muted text per leg ("Walking time 48 s, within the expected range").

- Route styles: confirmed thick solid, ML-verified solid thinner with an 'ML' badge, unverified hollow marker with a faint dashed leg (toggle to hide); legs across a segment gap are dashed and labelled 'gap of 9 h'.
- Day selector (All days, Day 1, Day 2...) and a timeline grouped by local date; the last verified location pulses with 'seen 12 min ago'.
- Note under the map: 'Approximate route, straight lines between cameras'.

## SOLID and design patterns
- Strategy (`IJourneyStrategy`), Observer (confirmation triggers recompute), Template Method (processor), SRP, OCP.

## Acceptance criteria (all must be shown with real output)
- hand-computed graphs give the expected best path and ordering (impossible edges excluded)
- a real multi-camera walk reconstructs correctly
- bursts of confirmations trigger one recompute
- a two-day trail splits into two segments joined by a dashed gap leg
- unverified sightings never join the solid route
- the day selector filters map and timeline

## Rollback
revert; sightings remain visible as a list

## Docs to update
API, DATA_MODEL, DATA_FLOW (flow E), EVENTS, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
fake paths for display

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
