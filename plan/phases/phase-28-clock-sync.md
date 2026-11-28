# Phase 28: Clock synchronisation

**Part 4: Cameras and streaming** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Measured per-camera clock offsets so cross-camera timing is trustworthy.

## Ready when (definition of ready)
- Phases 25 and 27 done
- a phone with a deliberately wrong clock for testing

## Architecture delta (what this phase changes in the system)
- Adds clock synchronisation and per-camera offsets.

## Features delivered
- NTP-style sync, median offsets, manual CCTV override.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `POST /time/sync`, `PATCH /cameras/:id/clock-offset`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `cameras.clockOffsetMs`, `clockSamples`, `clockOffsetSource`. Redis `ctx:cameras`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/time/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{sync-time.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{time-object-cache.service,time-list-cache.service,time-cache.keys,time-cache.module}.ts  messaging/{publishers/time.publisher.ts,contracts/}  time-queue.module.ts
  presentation/    controllers/{time.controller.ts}  guards/  decorators/  dto/
  time.module.ts  time.tokens.ts

backend/modules/cameras/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{record-clock-offset.use-case.ts,set-manual-clock-offset.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{cameras-object-cache.service,cameras-list-cache.service,cameras-cache.keys,cameras-cache.module}.ts  messaging/{publishers/cameras.publisher.ts,contracts/}  cameras-queue.module.ts
  presentation/    controllers/{cameras.controller.ts}  guards/  decorators/  dto/
  cameras.module.ts  cameras.tokens.ts
frontend/src/features/mobile/hooks/use-clock-sync.ts  frontend/src/features/cameras/components/clock-card.tsx
```

## Task summary (each task ends with one commit)
1. POST /time/sync returning t1 (receive) and t2 (send); the client records t0 and t3 and computes theta = ((t1 - t0) + (t2 - t3)) / 2.
   - Commit: `feat(time): sync endpoint`
2. POST /cameras/:id/clock-offset with {theta, rtt}; keep the last 5 samples, discard high-RTT outliers, store the median as clockOffsetMs.
   - Commit: `feat(cameras): median offset estimation`
3. Mobile page syncs at start and every 5 minutes; admin can enter a manual offset for CCTV.
   - Commit: `feat(web): sync schedule and manual offset`
4. Cache offsets for the ML service; show offset and sample age on the camera page.
   - Commit: `feat(cameras): offset cache and display`

## Detailed instructions (do these in order)
**Task 1: Sync endpoint**
1. `POST /time/sync` receives `{t0}` and returns `{t1, t2}` where `t1` is the receive time and `t2` the send time in milliseconds. Commit.

**Task 2: Offset estimation**
1. Client computes `theta` and `rtt`; `POST /cameras/:id/clock-offset` validates ownership and passes the sample to `IClockEstimator`.
2. `MedianClockEstimator` drops samples with `rtt > 800`, keeps 5, returns the median offset. Persist `clockSamples` and `clockOffsetMs`. Commit.

**Task 3: Schedule and manual override**
1. Mobile page syncs at start and every 5 minutes. Admin can set a manual CCTV offset (step-up, audited, `clockOffsetSource: 'manual'`). Commit.

**Task 4: Cache and display**
1. Update `ctx:cameras` after each change; add the Clock card to the camera page. Test with a phone clock changed by a known amount. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IClockEstimator`. Implements: `MedianClockEstimator`. Injected: estimator into `ClockOffsetService`.
- Polymorphism: other estimators (Kalman filter) can replace the median. Inheritance vs composition: composition.

## Database responsibility (which store and why)
MongoDB: offsets and samples. Redis: cached offsets for ML.

## Frontend rendering and component boundaries
- Camera page Clock card is a small client island; the page remains a server shell with its `loading`, `error` and `not-found` files.

## Implementation notes
- Sync round: client sends `t0` (local send time) to `POST /time/sync`; server returns `{t1, t2}`; client records `t3`; `theta = ((t1 - t0) + (t2 - t3)) / 2`, `rtt = (t3 - t0) - (t2 - t1)`. Reject samples with `rtt > 800 ms`; keep median of 5. Convention: server time = camera time + `clockOffsetMs`.

## Data schema
Camera gains `clockSamples: { theta: number; rtt: number; at: Date }[]` (max 5) and `clockSyncedAt?: Date`, `clockOffsetSource: 'auto' | 'manual'`.

## Types and contracts
```ts
export interface TimeSyncResponse { t1: number; t2: number }
export class ClockOffsetDto { @IsNumber() theta: number; @IsNumber() @Min(0) rtt: number }
export interface IClockEstimator { add(samples: ClockSample[], next: ClockSample): { offsetMs: number; samples: ClockSample[] } }
```

## Server changes
- `time/time.controller.ts` (`POST /time/sync`, public to authenticated mobile or web), `cameras/clock-offset.service.ts` implementing `IClockEstimator` (median with outlier rejection), `PATCH /cameras/:id/clock-offset` and manual override route (audited).

## Client changes
- `frontend/src/features/mobile/hooks/use-clock-sync.ts` runs at start and every 5 min; camera page section "Clock" showing offset, last sync, source.

## UI specification
- Camera page "Clock" card: large value "+132 ms", muted line "Synced 3 min ago (auto)", a warning chip when older than 15 minutes, and for CCTV an "Enter manual offset" button opening a small dialog (number field, reason textarea, step-up).

## SOLID and design patterns
- Strategy (`IClockEstimator`: median now, other estimators later), SRP, OCP.

## Acceptance criteria (all must be shown with real output)
- a phone clock off by a known amount is corrected to within 100 ms on Wi-Fi
- stale offsets are flagged
- manual CCTV offsets are audited

## Rollback
reset offsets to 0 (documented as uncorrected)

## Docs to update
API, DATA_MODEL, DATA_FLOW, CODEMAP, FEATURES, RUNBOOK, PROGRESS, CHANGELOG, TESTING

## Do NOT
use offsets in matching yet

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
