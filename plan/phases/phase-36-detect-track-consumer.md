# Phase 36: Detection, tracking and the consumer

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Consume frame events, detect and track people per camera, gate crops and schedule embeddings, reliably.

## Ready when (definition of ready)
- Phases 33, 34, 35 done

## Architecture delta (what this phase changes in the system)
- Adds the consumer pipeline: idempotent Kafka handler, tracker registry, track state, embed schedule.

## Features delivered
- Per-camera tracks, gated crops, scheduled batched embeddings, DLQ.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- Kafka: consumes `frames.raw`; produces `tracks.updated`, `*.dlq`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `evt:{eventId}`. In-process only: `TrackState`.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/workers/pipeline/{consumer,frame_handler,idempotency,retry_dlq,tracker_registry,track_state,embed_schedule,batcher}.py
ml-service/src/inference/pipeline/stages/{frame_load,person_detect,track,gate,embed,publish}.py  ml-service/src/inference/pipeline/pipeline_factory.py
```

## Task summary (each task ends with one commit)
1. KafkaConsumerAdapter with manual commits after full handling, group ml-pipeline, rebalance handling; Idempotency.claim(eventId) using SET NX evt:{eventId} EX 86400; 3 retries with backoff then <topic>.dlq with error info, so a poison message never blocks a partition.
   - Commit: `feat(ml): consumer idempotency retry dlq`
2. FrameLoadStage (skip and log when the frame expired) and PersonDetectStage.
   - Commit: `feat(ml): load and detect stages`
3. ITracker with ByteTrackTracker, one instance per camera in a TrackerRegistry (LRU eviction, reset after long gaps); document that per-camera ordering relies on Kafka partitioning by cameraId.
   - Commit: `feat(ml): bytetrack per camera`
4. TrackState in memory only: best 3 face and 3 body crops by quality, last embeddings, first and last seen; expire after 2 minutes unseen (privacy rule).
   - Commit: `feat(ml): in-memory track state`
5. Gate stage setting the face-mask flag mf; EmbedSchedule (Strategy): embed at track start, on quality improvement of at least 20%, every 2 s for the first 10 s, then every 10 s; batch 16 crops or 20 ms in FP16.
   - Commit: `feat(ml): gate stage and embed schedule`
6. Publish tracks.updated {eventId, cameraId, trackId, bbox, ts, hasFace, quality}; crops stay in process memory.
   - Commit: `feat(ml): publish track updates`

## Detailed instructions (do these in order)
**Task 1: Consumer, idempotency, DLQ**
1. `BaseEventHandler` (Python) with `handle(msg)` template: validate schema, claim id via `SET NX`, call abstract `process`, commit.
2. `KafkaConsumerAdapter` commits only after success; retries 3 times with backoff then publishes to the DLQ with error info. Commit.

**Task 2: Load and detect**
1. `FrameLoadStage` and `PersonDetectStage` extend `Stage`. Commit.

**Task 3: Tracking**
1. `ByteTrackTracker implements ITracker`; `TrackerRegistry` keeps one per camera with LRU eviction. Commit.

**Task 4: Track state**
1. `TrackState` keeps the best 3 crops per modality; a sweeper drops states unseen for 2 minutes. Commit.

**Task 5: Gate and embed schedule**
1. `GateStage` calls the chains and sets `mf`; `TimedEmbedSchedule implements EmbedSchedule`; `DynamicBatcher` groups crops (16 or 20 ms). Commit.

**Task 6: Publish**
1. `PublishStage` emits `tracks.updated` validated against the schema. Test duplicates, poison messages and a restart. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ITracker`, `EmbedSchedule`, `IMessageHandler`. Base classes: `BaseEventHandler`, `Stage`, `BasePipeline`.
- Extends: `FrameEventHandler extends BaseEventHandler`; stages extend `Stage`; `InferencePipeline extends BasePipeline`. Abstract: `process`. Overridden: each stage's `process`.
- Injected: tracker registry, embedders, publisher, idempotency service. Polymorphism: swappable trackers and schedules.
- Inheritance: the handler template (validate, claim, process, commit) is shared; stages are composed into the pipeline.

## Database responsibility (which store and why)
Redis: frames (read), idempotency keys, per-camera stats later. Kafka: input and output topics, DLQ. No Mongo or Pinecone writes here; crops stay in memory.

## Implementation notes
- Process one partition's messages in order. Use one tracker per camera id; because the key is cameraId, one consumer instance owns a camera at a time.
- Manual commit only after the full pipeline and the output publish succeeded.
- Crops never leave process memory unless a candidate is emitted (Phase 40).

## Data schema
`tracks.updated` event (JSON):
```json
{ "schemaVersion": 1, "eventId": "uuid", "ts": 1731650123456, "cameraId": "...", "trackId": "cam03-17", "bbox": [x1,y1,x2,y2], "hasFace": true, "quality": 0.71 }
```
In-memory `TrackState` (Python dataclass), not persisted.

## Types and contracts
```python
@dataclass
class TrackState:
    track_id: str; camera_id: str; first_ts: int; last_ts: int; frames: int = 0
    best_faces: list[CropRecord] = field(default_factory=list)   # max 3 by quality
    best_bodies: list[CropRecord] = field(default_factory=list)  # max 3 by quality
    last_face_emb: np.ndarray | None = None; last_body_emb: np.ndarray | None = None; last_embed_ts: int = 0
class ITracker(Protocol):
    def update(self, detections: list[Box], ts: int) -> list[TrackedBox]: ...
class EmbedSchedule(Protocol):
    def should_embed(self, state: TrackState, now_ts: int, quality_gain: float) -> bool: ...
class IMessageHandler(Protocol):
    def handle(self, msg: KafkaMessage) -> None: ...
```

## Server changes
- `app/workers/pipeline/{consumer,idempotency,retry_dlq,tracker_registry,track_state,embed_schedule,batcher}.py`, stages `FrameLoadStage`, `PersonDetectStage`, `TrackStage`, `GateStage`, `EmbedStage`, `PublishStage` assembled by `PipelineFactory`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Pipeline, Strategy (`EmbedSchedule`, `ITracker`), Factory (`PipelineFactory`), Chain (gate), Template Method (consumer loop), Adapter (Kafka).

## Acceptance criteria (all must be shown with real output)
- a duplicate message is processed once
- a malformed message lands in the DLQ after 3 tries without blocking later ones
- real multi-person clips keep stable track ids
- track memory is released after 2 minutes
- killing the worker loses no events on restart

## Rollback
stop the consumer; offsets let you replay within retention

## Docs to update
EVENTS, DATA_FLOW, ARCHITECTURE, DECISIONS (partition ordering), CODEMAP, FEATURES, TESTING (throughput), PROGRESS, CHANGELOG

## Do NOT
query Pinecone

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
