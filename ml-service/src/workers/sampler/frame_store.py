"""JPEG encoding, bounded drop-oldest buffer, and CameraWorker."""

from __future__ import annotations

import logging
import time
import uuid
from collections import deque

import cv2
import numpy as np

from src.core.base_worker import BaseWorker
from src.core.metrics import FRAMES_DROPPED_TOTAL, FRAMES_TOTAL
from src.core.types.events import FramesRawV1
from src.infrastructure.kafka_producer import IEventPublisher, KafkaQueueFullError
from src.infrastructure.redis_frame_store import IFrameStore
from src.workers.sampler.camera_registry import ActiveCamera
from src.workers.sampler.motion_gate import MotionGate
from src.workers.sampler.sampling_policy import SamplingPolicy
from src.workers.sampler.stream_reader import CapturedFrame, IStreamReader

logger = logging.getLogger(__name__)


def encode_jpeg(frame: np.ndarray, quality: int = 85) -> bytes:
    """Encode an image array as JPEG at the configured quality (default 85)."""
    ok, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not ok:
        raise RuntimeError("cv2.imencode('.jpg') failed")
    return buf.tobytes()


class BoundedFrameBuffer:
    """Fixed-capacity buffer that drops the oldest frame when full."""

    def __init__(self, maxlen: int = 4) -> None:
        self._maxlen = max(1, maxlen)
        self._items: deque[CapturedFrame] = deque()

    def push(self, frame: CapturedFrame) -> int:
        dropped = 0
        while len(self._items) >= self._maxlen:
            self._items.popleft()
            dropped += 1
        self._items.append(frame)
        return dropped

    def pop_newest_and_discard_older(self) -> tuple[CapturedFrame | None, int]:
        if not self._items:
            return None, 0
        newest = self._items.pop()
        stale = len(self._items)
        self._items.clear()
        return newest, stale

    def __len__(self) -> int:
        return len(self._items)


class CameraWorker(BaseWorker):
    """Samples frames from one camera, gates motion, stores JPEG in Redis, and emits pointer."""

    def __init__(
        self,
        camera: ActiveCamera,
        *,
        reader: IStreamReader,
        motion_gate: MotionGate,
        policy: SamplingPolicy,
        frame_store: IFrameStore,
        publisher: IEventPublisher,
        ttl_seconds: int = 600,
        jpeg_quality: int = 85,
        max_buffer_frames: int = 4,
        kafka_backpressure_threshold: int = 400,
        redis_latency_budget_ms: float = 150.0,
        metrics_interval_seconds: float = 30.0,
    ) -> None:
        super().__init__(camera.id, metrics_interval_seconds=metrics_interval_seconds)
        self.camera = camera
        self._reader = reader
        self._motion_gate = motion_gate
        self._policy = policy
        self._frame_store = frame_store
        self._publisher = publisher
        self._ttl_seconds = ttl_seconds
        self._jpeg_quality = jpeg_quality
        self._buffer = BoundedFrameBuffer(maxlen=max_buffer_frames)
        self._kafka_backpressure_threshold = kafka_backpressure_threshold
        self._redis_latency_budget_ms = redis_latency_budget_ms
        self._last_motion = 0.0
        self._last_redis_latency_ms = 0.0
        self._last_sampled_at = 0.0

    def _record_drop(self, count: int = 1) -> None:
        if count <= 0:
            return
        self.metrics().record_dropped(count)
        FRAMES_DROPPED_TOTAL.labels(camera=self.camera.id).inc(count)
        FRAMES_TOTAL.labels(camera=self.camera.id, outcome="dropped").inc(count)

    async def stop(self) -> None:
        await super().stop()
        await self._reader.close()

    async def run_once(self) -> None:
        captured = await self._reader.read_frame()
        if captured is None:
            return

        self.metrics().record_in()
        now = time.monotonic()
        backlog = self._publisher.queue_length() + len(self._buffer)
        target_fps = self._policy.target_fps(self.camera.id, self._last_motion, backlog)
        min_interval = 1.0 / max(0.1, target_fps)

        if self._last_sampled_at > 0.0 and (now - self._last_sampled_at) < min_interval:
            self.metrics().record_skipped()
            FRAMES_TOTAL.labels(camera=self.camera.id, outcome="skipped").inc()
            return

        decision = self._motion_gate.evaluate(captured.image)
        self._last_motion = decision.motion
        if not decision.keep:
            self.metrics().record_skipped()
            FRAMES_TOTAL.labels(camera=self.camera.id, outcome="skipped").inc()
            return

        # Push into bounded buffer; drop oldest if full.
        overflow = self._buffer.push(captured)
        if overflow:
            self._record_drop(overflow)

        # If under backpressure, keep only newest frame and drop stale ones.
        under_pressure = (
            self._publisher.queue_length() >= self._kafka_backpressure_threshold
            or self._last_redis_latency_ms > self._redis_latency_budget_ms
        )
        frame_to_publish, stale_drops = self._buffer.pop_newest_and_discard_older()
        if stale_drops:
            self._record_drop(stale_drops)
        if frame_to_publish is None:
            return
        if under_pressure and self._publisher.queue_length() >= self._kafka_backpressure_threshold:
            self._record_drop(1)
            return

        t0 = time.perf_counter()
        jpeg_bytes = encode_jpeg(frame_to_publish.image, quality=self._jpeg_quality)
        redis_key = f"frame:{self.camera.id}:{frame_to_publish.ts_ms}"
        self._last_redis_latency_ms = await self._frame_store.put(
            redis_key,
            jpeg_bytes,
            ttl_seconds=self._ttl_seconds,
        )

        event = FramesRawV1(
            schemaVersion=1,
            eventId=uuid.uuid4(),
            ts=frame_to_publish.ts_ms,
            cameraId=self.camera.id,
            seq=frame_to_publish.seq,
            redisKey=redis_key,
            width=frame_to_publish.width,
            height=frame_to_publish.height,
        )
        try:
            self._publisher.publish("frames.raw", self.camera.id, event)
        except KafkaQueueFullError:
            self._record_drop(1)
            logger.warning(
                "frames_dropped_total camera=%s reason=kafka_queue_full",
                self.camera.id,
            )
            return

        self._last_sampled_at = now
        latency_ms = (time.perf_counter() - t0) * 1000.0
        self.metrics().record_kept(latency_ms)
        FRAMES_TOTAL.labels(camera=self.camera.id, outcome="kept").inc()
