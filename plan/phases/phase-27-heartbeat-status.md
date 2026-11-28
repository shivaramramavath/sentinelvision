# Phase 27: Heartbeat and camera status

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Reliable online and offline status for every camera.

## Ready when (definition of ready)
- Phases 22, 24, 25 done

## Architecture delta (what this phase changes in the system)
- Adds heartbeat, status service, offline sweeper and camera events to Kafka.

## Features delivered
- Accurate online/offline status with live UI.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /cameras/:id/heartbeat`. Socket: `camera.status`. Kafka: `camera.events`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `hb:{cameraId}`, `buf:camera:lastHeartbeat`, `ctx:cameras`. Mongo `cameras.status`, `lastHeartbeatAt`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/cameras/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{record-heartbeat.use-case.ts,apply-camera-status.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{cameras-object-cache.service,cameras-list-cache.service,cameras-cache.keys,cameras-cache.module}.ts  messaging/{publishers/cameras.publisher.ts,contracts/}  cameras-queue.module.ts
  presentation/    controllers/{cameras.controller.ts}  guards/  decorators/  dto/
  cameras.module.ts  cameras.tokens.ts
  (jobs run in backend/apps/worker: offline-sweeper.job, cctv-poller.job)
```

## Task summary (each task ends with one commit)
1. Heartbeat ingestion: mobile POST /cameras/:id/heartbeat every 10 s; CCTV poller reads MediaMTX path readiness every 15 s; both set Redis hb:{id} with a 45 s TTL and push lastHeartbeatAt into the write-behind buffer.
   - Commit: `feat(cameras): heartbeat ingestion`
2. CameraStatusService persisting transitions immediately and emitting CameraStatusChanged; important data never waits in a buffer.
   - Commit: `feat(cameras): status transitions`
3. Offline sweeper cron every 30 s using the Redis lock so one instance runs it; marks cameras offline when hb: expired.
   - Commit: `feat(cameras): offline sweeper`
4. Publish camera.status over sockets and produce camera.events on Kafka (online or offline with cameraId and ts).
   - Commit: `feat(cameras): status realtime and kafka events`
5. Put status and clockOffsetMs in the cameras cache for the ML service.
   - Commit: `feat(cameras): cache status`

## Detailed instructions (do these in order)
**Task 1: Heartbeat ingestion**
1. `POST /cameras/:id/heartbeat` (mobile operator for their camera) sets `hb:{id}` (45 s TTL) and adds `lastHeartbeatAt` to the write-behind buffer.
2. `CctvPollerJob` reads MediaMTX path readiness every 15 s and does the same for CCTV. Commit.

**Task 2: Status transitions**
1. `CameraStatusService.apply(cameraId, isUp)` compares with stored status; on change updates Mongo immediately, invalidates the cache and emits `CameraStatusChanged`. Commit.

**Task 3: Sweeper**
1. `OfflineSweeperJob` every 30 s with the Redis lock finds cameras marked online whose `hb:` key is missing and calls `apply(..., false)`. Commit.

**Task 4: Events**
1. Emit `camera.status` to sockets and publish `camera.events` to Kafka with the event schema. Commit.

**Task 5: Cache**
1. Write status and `clockOffsetMs` into `ctx:cameras` for the ML service. Test by stopping a real stream. Commit and report.

**Where background code runs:** processors, cron jobs and Kafka consumers of this phase are registered in `backend/apps/worker` (through the feature's queue module), not in the API app. Realtime events from them go through the Redis socket emitter.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IHeartbeatSource`, `IEventPublisher`. Base classes: `BaseScheduledJob` (lock, timing, status) used by the sweeper and poller. Implements: `MobileHeartbeatSource`, `CctvHeartbeatSource`, `KafkaEventPublisher`.
- Injected: sources, status service, lock. Abstract: `BaseScheduledJob.run`. Polymorphism: status service accepts any source. Inheritance: jobs share an identical lock and timing lifecycle.

## Database responsibility (which store and why)
Redis: heartbeat keys (TTL) and write-behind buffer. MongoDB: status transitions (immediate) and `lastHeartbeatAt` (flushed). Kafka: camera events for the sampler.

## Implementation notes
- Status is derived, not guessed: `online` iff `hb:{id}` exists. Transition handler compares with the stored status to avoid duplicate events.
- `lastHeartbeatAt` goes through the write-behind buffer (`buf:camera:lastHeartbeat`), flushed every minute (Phase 52). Status transitions write immediately.

## Data schema
No new collections. Redis: `hb:{cameraId}` (TTL 45 s), `buf:camera:lastHeartbeat` hash.

## Types and contracts
```ts
export class HeartbeatDto { @IsOptional() @IsInt() batteryPct?: number; @IsOptional() @IsString() networkType?: string }
export interface CameraStatusChange { cameraId: Id; from: CameraStatus; to: CameraStatus; at: IsoDate }
export interface CameraEventMessage { schemaVersion: 1; eventId: string; ts: number; cameraId: string; status: 'online' | 'offline' }
```

## Server changes
- `cameras/{heartbeat.service,camera-status.service,offline-sweeper.job,cctv-poller.job}.ts`; route `POST /cameras/:id/heartbeat`; Kafka producer for `camera.events` behind `IEventPublisher`.

## Client changes
- `frontend/src/features/cameras/hooks/use-camera-status.ts` (reads socket plus cache); `StatusDot` shows live status everywhere.

## UI specification
- Status dot with label: Online (green), Offline (red), Registered (grey), Disabled (grey outline). Tooltip "Last seen 2 min ago" (relative time updates every 30 s).
- Mobile stream page shows a small chip "Heartbeat OK" with last time.

## SOLID and design patterns
- Observer (status change events), Strategy (two heartbeat sources behind `IHeartbeatSource`), Template Method (jobs), OCP (new source such as ONVIF later).

## Acceptance criteria (all must be shown with real output)
- stopping a real stream shows offline in about 45 s with a live UI update
- two API instances run one sweeper
- heartbeats cause no per-request Mongo writes

## Rollback
disable the sweeper; statuses stop updating but nothing is lost

## Docs to update
EVENTS, DATA_MODEL, API, CODEMAP, FEATURES, RUNBOOK, PROGRESS, CHANGELOG, TESTING

## Do NOT
add the sampler

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
