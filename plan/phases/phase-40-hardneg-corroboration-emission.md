# Phase 40: Hard negatives, corroboration and candidate emission

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Emit a candidate only with corroborated evidence, suppressing known look-alikes.

## Ready when (definition of ready)
- Phases 38, 39 done

## Updated in this version (latest decisions)
- Threshold profiles carry `auto`, `faceOnlyStrict` and `margin` settings; the emitted event includes the evidence block from phase 40b.

## Architecture delta (what this phase changes in the system)
- Adds thresholds (API module and ML strategy), hard-negative filter, corroboration and emission.

## Features delivered
- Band mapping, suppression of look-alikes, 2-frame corroboration, candidate events with crops in Redis.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /internal/thresholds`. Kafka: produces `matches.candidate`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `threshold_profiles`. Redis `cand:{eventId}:*` (30 min), `hardneg:invalidate`. Pinecone `hardneg` namespace.

## Folder structure (files created or changed in this phase)
```text
backend/modules/thresholds/
  domain/          entities/{threshold-profile.entity.ts}  value-objects/  events/  interfaces/{threshold-profile-repository.interface.ts}  enums/
  application/     use-cases/{get-thresholds.use-case.ts,upsert-thresholds.use-case.ts}  services/  dto/  mappers/{threshold-profile.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{threshold-profile.repository.ts}  schemas/{threshold-profile.schema.ts}  cache/{thresholds-object-cache.service,thresholds-list-cache.service,thresholds-cache.keys,thresholds-cache.module}.ts  messaging/{publishers/thresholds.publisher.ts,contracts/}  thresholds-queue.module.ts
  presentation/    controllers/{thresholds.controller.ts}  guards/  decorators/  dto/
  thresholds.module.ts  thresholds.tokens.ts
ml-service/src/inference/matching/{hard_negatives,thresholds,corroboration,emitter}.py  ml-service/src/inference/pipeline/stages/{hardneg,corroborate,emit}.py
```

## Task summary (each task ends with one commit)
1. Minimal ThresholdProfile in the API (default profile, read-only for now) with an internal endpoint; ThresholdStrategy mapping probability to low, medium or high, with stricter bands for Re-ID-only.
   - Commit: `feat(api): default threshold profile`
2. HardNegativeFilter: per-case Re-ID hard negatives from the Pinecone hardneg namespace cached in memory and refreshed by Redis pub/sub; suppress at similarity 0.88 or more; between 0.65 and 0.88 subtract 0.75 * (s_neg - 0.60) from the Re-ID score.
   - Commit: `feat(ml): hard negative filter`
3. CorroborationPolicy: emit only with at least 2 independent frames above threshold or one high-quality face match; Re-ID-only requires 2 frames; deduplicate (track, case) re-emission unless the band improves.
   - Commit: `feat(ml): corroboration policy`
4. Emit matches.candidate with scores, probability, band, modalities, model version and a score explanation; keep candidate crops and 3 context frames in Redis for 30 minutes.
   - Commit: `feat(ml): candidate emission`
5. Privacy verification test: non-matching tracks' embeddings and crops are gone within 2 minutes and never reach Pinecone, Mongo, disk or logs.
   - Commit: `test(ml): privacy cleanup verification`

## Detailed instructions (do these in order)
**Task 1: Thresholds**
1. API: `ThresholdProfile` schema, migration, seeded default through a migration script (configuration, not sample data), `GET /internal/thresholds` and a Redis cache.
2. ML: `ProfileThresholdStrategy implements IThresholdStrategy` mapping probability to bands, stricter for body-only. Commit.

**Task 2: Hard negatives**
1. `HardNegativeFilter` loads `hardneg` vectors per case into memory, refreshes on `hardneg:invalidate`, suppresses at 0.88 and penalises between 0.65 and 0.88. Commit.

**Task 3: Corroboration**
1. `FrameCorroboration implements CorroborationPolicy` stores per `(track, case)` hits; emits when 2 independent frames or one high-quality face match; deduplicate re-emission unless the band improves. Commit.

**Task 4: Emission**
1. `CandidateEmitter` builds `MatchesCandidateV1`, stores crops and 3 context frames in Redis for 30 minutes, publishes. Commit.

**Task 5: Privacy test**
1. Run a clip with non-matching people and assert nothing about them exists in Pinecone, Mongo, disk or logs after 2 minutes. Commit and report.

**Module checklist (do alongside the tasks; each file extends its base class from backend/libs)**
1. Domain: entities and value objects as pure TypeScript, repository interface and domain events.
2. Application: one use case per action extending `BaseUseCase`, DTOs, mapper contracts; shared logic only in an application service.
3. Infrastructure: Mongoose schema (with the migration), repository extending `BaseRepository` (maps schema to entity), object cache and list cache services extending the base cache classes (namespace and TTL, cache table row), publisher extending `BasePublisher` (events go through the outbox), processor extending `BaseProcessor` where there is background work (registered in the worker app), websocket folder only if realtime events exist.
4. Presentation: thin controllers, guards and decorators; responses are DTOs.
5. Wiring: the module file and the tokens file; a cache listener that invalidates caches on the module's events.
6. Tests: contract tests for each concrete class, an integration test of the write path (use case, transaction with outbox, event, invalidation) and the read path (miss, load, hit).

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IThresholdStrategy`, `CorroborationPolicy`, `IHardNegativeStore`. Base classes: `Stage`. Extends: `HardNegativeStage`, `CorroborationStage`, `EmitStage` extend `Stage`.
- Injected: strategies into stages. Polymorphism: threshold and corroboration policies swappable.
- Inheritance: stages share the pipeline contract; policies are composed.
- **Layers and kit:** Threshold follows the four-layer module: domain (entities, value objects, aggregates, events, interfaces), application (one use case per action extending BaseUseCase, DTOs, mappers), infrastructure (repository extending BaseRepository, Mongoose schema, object and list cache services extending the base cache classes, publisher extending BasePublisher through the outbox, processor extending BaseProcessor registered in the worker app) and presentation (controllers, guards). DI tokens live in the module tokens file; the websocket folder exists only if the module emits realtime events. Application services hold only logic shared by several use cases.

## Database responsibility (which store and why)
MongoDB (via API): threshold profiles (authoritative). Redis: threshold cache, corroboration state, candidate crops (30 min TTL). Pinecone: `hardneg` namespace reads.

## Implementation notes
- Band mapping uses probability cut points from the active `ThresholdProfile`: `{ low, medium, high }` plus stricter `reidOnly` cut points. Default profile is seeded by a migration script (configuration, not sample data).
- Corroboration state is per `(trackId, caseId)`: list of frame timestamps above threshold; emit when it has 2 independent frames at least `min_gap_ms` apart or one high-quality face pass.
- Hard-negative cache refreshes on Redis channel `hardneg:invalidate`.

- `ThresholdProfile` gains `verify: { auto, faceOnlyStrict, margin }`; ML only uses alert bands here. The verification module (phase 42c) applies the verify values.

## Data schema
```ts
@Schema({ timestamps: true })
export class ThresholdProfile {
  @Prop({ enum: ['default', 'site', 'camera_group'], default: 'default' }) scope: string; @Prop() scopeRef?: string;
  @Prop({ type: { low: Number, medium: Number, high: Number } }) bands: Bands;
  @Prop({ type: { low: Number, medium: Number, high: Number } }) reidOnlyBands: Bands;
  @Prop({ default: true }) active: boolean;
}
// indexes: { scope: 1, scopeRef: 1, active: 1 }
```
Candidate crops in Redis: `cand:{eventId}:face|body|ctx{n}` (JPEG, TTL 1800 s).

## Types and contracts
```python
class Bands(BaseModel): low: float; medium: float; high: float
class IThresholdStrategy(Protocol):
    def band(self, p: float, modalities: set[str], camera_id: str) -> Literal["below","low","medium","high"]
class CorroborationPolicy(Protocol):
    def update(self, key: tuple[str,str], hit: FrameHit) -> bool   # True when ready to emit
class MatchesCandidateV1(BaseModel): schemaVersion: Literal[1]; eventId: UUID4; caseId: str; trackId: str; cameraId: str; ts: int; scores: dict; probability: float; band: str; modalities: list[str]; modelVersion: str; explanation: dict; cropKeys: list[str]
```

## Server changes
- ML: `app/matching/{hard_negatives,thresholds,corroboration,emitter}.py`; API: `thresholds/{thresholds.module,service,repository}.ts`, `GET /internal/thresholds`, migration `scripts/seed-default-thresholds.ts`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy (thresholds, corroboration), Observer (pub/sub cache refresh), Chain (suppress, penalise, fuse, band, corroborate), SRP, OCP.

## Acceptance criteria (all must be shown with real output)
- on real footage a look-alike does not pass with two frames
- one lucky frame does not alert
- an enrolled person walking past produces one candidate with a band
- the privacy test passes

## Rollback
stop emission by deactivating the fusion artifact

## Docs to update
DATA_FLOW (flow C complete), EVENTS (matches.candidate), SECURITY (privacy proof), DATA_MODEL, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
persist candidates (Phase 42)

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
