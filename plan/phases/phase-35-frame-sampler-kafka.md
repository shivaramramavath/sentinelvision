# Phase 35: Frame sampler and Kafka

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Live streams become a bounded, correctly keyed flow of frame pointers on Kafka, with frames held briefly in Redis.

## Ready when (definition of ready)
- Phases 02, 27, 32 done
- a live camera or a real looped video

## Architecture delta (what this phase changes in the system)
- Adds the sampler worker (separate process) feeding Redis frames and Kafka pointers.

## Features delivered
- RTSP stream reading, adaptive fps, motion gate, drop policy, metrics.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /internal/cameras/active` (consumed). Kafka: produces `frames.raw`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `frame:{cameraId}:{ts}` (TTL 600 s).

## Folder structure (files created or changed in this phase)
```text
ml-service/src/workers/sampler/{main,camera_registry,stream_reader,motion_gate,frame_store,sampling_policy}.py
ml-service/src/core/base_worker.py  ml-service/src/infrastructure/{kafka_producer,redis_frame_store}.py
```

## Task summary (each task ends with one commit)
1. IEventPublisher with a KafkaProducerAdapter (confluent-kafka, idempotent producer, key cameraId, bounded queue); the frames.raw event {schemaVersion, eventId, cameraId, ts, seq, redisKey, width, height} validated against the Phase 08 schema before publishing.
   - Commit: `feat(sampler): kafka producer and frame event`
2. Camera discovery: GET /internal/cameras/active (service token, only consented, online cameras) at start, then camera.events on Kafka; a registry of running workers.
   - Commit: `feat(sampler): camera discovery`
3. Per-camera stream reader on the cam_{id}_ai path (PyAV or OpenCV over TCP) with exponential-backoff reconnect and capture timestamps; many cameras per process with a configured cap.
   - Commit: `feat(sampler): stream reader`
4. SamplingPolicy (Strategy): 2-8 fps adaptive to backpressure, CPU and motion; motion gate on a 64x64 grayscale mean absolute difference of at least 12 with a keepalive frame every N seconds.
   - Commit: `feat(sampler): sampling policy and motion gate`
5. Frame store: JPEG quality 85, SETEX frame:{cameraId}:{ts} 600 s then publish the pointer; under slowness drop the oldest and keep the newest, counting drops.
   - Commit: `feat(sampler): frame store and drop policy`
6. Metrics every 30 s per camera (fps in, kept, skipped, dropped, publish latency), graceful shutdown, entrypoint and Docker service.
   - Commit: `feat(sampler): metrics and entrypoint`

## Detailed instructions (do these in order)
**Task 1: Kafka producer**
1. `KafkaProducerAdapter implements IEventPublisher` with idempotence on and `acks=all`; validate payloads against the schema before sending. Commit.

**Task 2: Camera discovery**
1. Fetch `/internal/cameras/active` on start, subscribe to `camera.events`, and add or remove workers. Commit.

**Task 3: Stream reader**
1. A `StreamReader` per camera opens `cam_X_ai` over TCP with PyAV or OpenCV, reconnects with exponential backoff and stamps capture time; cap workers per process. Commit.

**Task 4: Policy and motion gate**
1. `AdaptiveSamplingPolicy implements SamplingPolicy` returns target fps 2-8 from motion and backlog.
2. `MotionGate` computes the 64x64 grayscale mean absolute difference and passes at 12 or above, plus a keepalive. Commit.

**Task 5: Frame store and drops**
1. Encode JPEG 85, `SETEX frame:{camera}:{ts}` 600, publish the pointer; on slowness drop oldest frames and count drops. Commit.

**Task 6: Metrics and entrypoint**
1. Log per camera metrics every 30 s, handle SIGTERM, add `sampler` Docker service. Test with a real stream and a paused Kafka. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IEventPublisher`, `SamplingPolicy`, `IFrameStore`. Base classes: `BaseWorker` (start, stop, loop, metrics) extended by `CameraWorker`.
- Implements: `KafkaProducerAdapter`, `AdaptiveSamplingPolicy`, `RedisFrameStore`. Injected: publisher, policy, store into the worker. Abstract: `BaseWorker.run_once`. Overridden: `CameraWorker.run_once`.
- Polymorphism: policy and publisher interchangeable. Inheritance: workers share lifecycle code.

## Database responsibility (which store and why)
Redis: JPEG frames (TTL 600 s). Kafka: frame pointers (`frames.raw`). MongoDB: none (the sampler reads camera config through the API).

## Implementation notes
- Sampler is a separate process (`python -m app.workers.sampler`), not part of the FastAPI server. One asyncio task per camera; use a thread for blocking decode.
- Backpressure: if Kafka queue length or Redis latency exceeds thresholds, drop to a lower fps and discard stale frames; log `frames_dropped_total`.

## Data schema
Redis: `frame:{cameraId}:{tsMs}` (JPEG bytes, TTL 600 s). Kafka `frames.raw` value (JSON per Phase 08 schema).

## Types and contracts
```python
class FrameEvent(BaseModel):
    schemaVersion: Literal[1] = 1; eventId: UUID4; cameraId: str; ts: int; seq: int; redisKey: str; width: int; height: int
class SamplingPolicy(Protocol):
    def target_fps(self, camera_id: str, motion: float, backlog: int) -> float: ...
class IEventPublisher(Protocol):
    def publish(self, topic: str, key: str, value: BaseModel, headers: dict[str,str] | None = None) -> None: ...
```

## Server changes
- `app/workers/sampler/{main,camera_registry,stream_reader,motion_gate,frame_store}.py`, `app/infra/kafka_producer.py`; API internal endpoint `GET /internal/cameras/active` (service token) returning id, name, `aiRtspUrl` (path on MediaMTX), clock offset.

## Client changes
None yet; optionally a read-only "Pipeline" widget on the camera page (Phase 47) later.

## UI specification
None.

## SOLID and design patterns
- Strategy (`SamplingPolicy`), Adapter (Kafka producer), Observer (camera events add or remove workers), SRP (reader, motion gate, store, publisher separate), DIP.

## Acceptance criteria (all must be shown with real output)
- messages arrive on frames.raw keyed by camera and the JPEG is fetchable by key
- keys vanish after 10 minutes
- a static scene is mostly skipped
- pausing Kafka causes drops, not memory growth
- a camera without consent is never sampled

## Rollback
stop the sampler; no other service depends on it yet

## Docs to update
EVENTS (frames.raw), DATA_FLOW, ARCHITECTURE, DATA_MODEL, RUNBOOK, CODEMAP, FEATURES, PROGRESS, CHANGELOG, TESTING

## Do NOT
run detection

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
