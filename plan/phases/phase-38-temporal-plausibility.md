# Phase 38: Temporal consistency and camera plausibility

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Add time and geography so one lucky frame or an impossible jump cannot raise a candidate.

## Ready when (definition of ready)
- Phases 28, 29, 37 done

## Updated in this version (latest decisions)
- Plausibility is gap-aware: after a long gap the score becomes a broad neutral prior; only 'too fast to be possible' stays a hard exclusion.

## Architecture delta (what this phase changes in the system)
- Adds time and geography scoring and the API context builder feeding Redis.

## Features delivered
- Temporal consistency, camera plausibility with clock offsets and topology.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /internal/context`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `ctx:cameras`, `ctx:topology`, `lastsighting:{caseId}`.

## Folder structure (files created or changed in this phase)
```text
backend/modules/context/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{build-context.use-case.ts,get-context.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{context-object-cache.service,context-list-cache.service,context-cache.keys,context-cache.module}.ts  messaging/{publishers/context.publisher.ts,contracts/}  context-queue.module.ts
  presentation/    controllers/{context.controller.ts}  guards/  decorators/  dto/
  context.module.ts  context.tokens.ts
ml-service/src/inference/matching/{temporal,plausibility,context_cache}.py
```

## Task summary (each task ends with one commit)
1. Temporal score S_temporal = rho_hit * (1 - min(1, Var(s)/v0)) over the track's scored frames, parameters in config.
   - Commit: `feat(ml): temporal consistency`
2. Internal API endpoints (service token) and Redis caches for topology, camera coordinates, clock offsets and lastsighting:{caseId}; ML reads only the caches.
   - Commit: `feat(api): internal context endpoints`
3. Plausibility: corrected elapsed time (UTC), hard bound below d/3.0, log-normal walking-speed term only up to the topology maximum plus a margin, and a broad neutral prior for longer gaps (a person seen 9 hours later is not implausible); soft prior when only the reporter point exists.
   - Commit: `feat(ml): gap-aware camera plausibility`
4. Unit tests with hand-computed cases (impossible jump scores 0, plausible walking scores high) and a harness over annotated multi-camera walks.
   - Commit: `test(ml): plausibility tests`

## Detailed instructions (do these in order)
**Task 1: Temporal score**
1. `TemporalScorer.score(frame_scores)` implements `rho_hit * (1 - min(1, Var/v0))`; unit test with hand-computed cases. Commit.

**Task 2: Context**
1. API builds `ctx:cameras`, `ctx:topology` and writes `lastsighting:{caseId}`; `ContextBuilder` rebuilds on `CameraStatusChanged`, `ClockOffsetChanged`, `TopologyChanged`.
2. `GET /internal/context` for cold start. ML `ContextCache` reads Redis only. Commit.

**Task 3: Plausibility**
1. `HardLogNormalPlausibility implements IPlausibility`: compute corrected elapsed time, distance via haversine or topology times, 0 below `d/3.0`, log-normal otherwise; soft prior when only the reporter point exists. Commit.

**Task 4: Tests**
1. Unit tests for impossible, plausible and missing-context cases; harness on annotated multi-camera walks. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IPlausibility`. Base classes: `BaseScorer`. Extends: `TemporalScorer`, `PlausibilityScorer` extend `BaseScorer`.
- Injected: context cache and plausibility strategy. Polymorphism: replace the plausibility model without touching the fuse stage. Inheritance: shared scorer contract.

## Database responsibility (which store and why)
Redis: context caches (topology, cameras, last sighting). MongoDB: source of those values via the API, never queried by ML.

## Implementation notes
- Context caches populated by the API: `ctx:topology`, `ctx:cameras` (coords, offset), `lastsighting:{caseId}` (`{cameraId, ts}` after each persisted candidate or confirmed sighting). ML reads only Redis; if absent it degrades with a logged `missing_context` reason.
- Clock-corrected time: `t* = (t2 - t1) + (offset2 - offset1)/1000` seconds.
- Plausibility score table: impossible (`t* < d / 3.0`) gives 0; otherwise `exp(-0.5 z^2)` with `z = (ln t* - ln(d / 1.4)) / sigma`.

- Gap rule: if `elapsed > maxTravelSec * gapFactor` (default factor 3) use a neutral score (0.5) instead of the log-normal term. Keep the hard exclusion for too-fast transitions.

## Data schema
Redis context shapes:
```json
{ "ctx:cameras": { "cam1": { "lat": 16.5, "lng": 80.6, "offsetMs": 120 } },
  "ctx:topology": [ { "from": "cam1", "to": "cam2", "minSec": 20, "maxSec": 90 } ],
  "lastsighting:{caseId}": { "cameraId": "cam1", "ts": 1731650100000 } }
```

## Types and contracts
```python
class PlausibilityInput(BaseModel): prev_camera: str | None; prev_ts: int | None; cam: str; ts: int; reporter_point: tuple[float,float] | None; reporter_ts: int | None
class IPlausibility(Protocol):
    def score(self, x: PlausibilityInput) -> tuple[float, str]   # (score, reason)
def temporal_score(frame_scores: list[float], kappa_low: float, v0: float) -> float
```
```ts
// API internal context endpoint
export interface ContextSnapshot { cameras: Record<Id, { lat: number; lng: number; offsetMs: number }>; topology: { from: Id; to: Id; minSec: number; maxSec: number }[] }
```

## Server changes
- ML: `app/matching/{temporal,plausibility,context_cache}.py`. API: `context/context.service.ts` rebuilding Redis caches on camera, topology or offset events; `GET /internal/context` (service token).

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy (`IPlausibility`: hard bound plus log-normal now, learned model later), Observer (API rebuilds caches on events), SRP, OCP.

## Acceptance criteria (all must be shown with real output)
- an impossible 5-second jump across distant cameras scores 0
- a normal walk scores high
- a wrong clock offset visibly degrades the score in an experiment
- missing context degrades gracefully with a logged reason
- a person re-seen after 9 hours is scored neutral, not implausible
- an impossible short jump still scores 0

## Rollback
set plausibility to neutral via config; matching continues

## Docs to update
DATA_FLOW, EVENTS, DATA_MODEL, API (internal), CODEMAP, TESTING, FEATURES, PROGRESS, CHANGELOG

## Do NOT
train fusion

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
