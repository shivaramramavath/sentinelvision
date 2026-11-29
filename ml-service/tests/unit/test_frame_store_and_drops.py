"""Unit tests for RedisFrameStore, BoundedFrameBuffer, and CameraWorker drop policy."""

from __future__ import annotations

import numpy as np
import pytest
from pydantic import BaseModel

from src.infrastructure.kafka_producer import KafkaQueueFullError
from src.workers.sampler.camera_registry import ActiveCamera
from src.workers.sampler.frame_store import BoundedFrameBuffer, CameraWorker, encode_jpeg
from src.workers.sampler.motion_gate import MotionGate
from src.workers.sampler.sampling_policy import AdaptiveSamplingPolicy
from src.workers.sampler.stream_reader import CapturedFrame


class FakeReader:
    def __init__(self, frames: list[CapturedFrame]) -> None:
        self._frames = list(frames)
        self.closed = False

    async def read_frame(self) -> CapturedFrame | None:
        return self._frames.pop(0) if self._frames else None

    async def close(self) -> None:
        self.closed = True


class FakeFrameStore:
    def __init__(self) -> None:
        self.items: dict[str, tuple[bytes, int]] = {}

    async def put(self, key: str, jpeg_bytes: bytes, ttl_seconds: int = 600) -> float:
        self.items[key] = (jpeg_bytes, ttl_seconds)
        return 1.5

    async def get(self, key: str) -> bytes | None:
        entry = self.items.get(key)
        return entry[0] if entry else None

    async def close(self) -> None:
        pass


class FakePublisher:
    def __init__(self, *, fail_full: bool = False, queued: int = 0) -> None:
        self.events: list[tuple[str, str, BaseModel]] = []
        self.fail_full = fail_full
        self.queued = queued

    def publish(
        self,
        topic: str,
        key: str,
        value: BaseModel,
        headers: dict[str, str] | None = None,
    ) -> None:
        del headers
        if self.fail_full:
            raise KafkaQueueFullError("queue full")
        self.events.append((topic, key, value))

    def queue_length(self) -> int:
        return self.queued

    def flush(self, timeout: float = 5.0) -> int:
        del timeout
        return 0

    def close(self) -> None:
        pass


def test_bounded_frame_buffer_drops_oldest_keeps_newest() -> None:
    buf = BoundedFrameBuffer(maxlen=2)
    img = np.zeros((32, 32, 3), dtype=np.uint8)
    assert buf.push(CapturedFrame(img, 100, 32, 32, 1)) == 0
    assert buf.push(CapturedFrame(img, 200, 32, 32, 2)) == 0
    assert buf.push(CapturedFrame(img, 300, 32, 32, 3)) == 1  # dropped seq 1
    newest, stale = buf.pop_newest_and_discard_older()
    assert newest is not None and newest.seq == 3
    assert stale == 1  # discarded seq 2


@pytest.mark.anyio
async def test_camera_worker_stores_jpeg_and_publishes_pointer() -> None:
    img = np.full((64, 64, 3), 100, dtype=np.uint8)
    jpeg = encode_jpeg(img, quality=85)
    assert jpeg[:2] == b"\xff\xd8"

    cam = ActiveCamera("cam-1", "Gate", "online", "rtsp://localhost:8554/cam_cam-1_ai")
    store = FakeFrameStore()
    pub = FakePublisher()
    worker = CameraWorker(
        cam,
        reader=FakeReader([CapturedFrame(img, 1732870000100, 64, 64, 1)]),
        motion_gate=MotionGate(),
        policy=AdaptiveSamplingPolicy(),
        frame_store=store,
        publisher=pub,
    )

    await worker.run_once()
    assert "frame:cam-1:1732870000100" in store.items
    raw_bytes, ttl = store.items["frame:cam-1:1732870000100"]
    assert ttl == 600
    assert raw_bytes[:2] == b"\xff\xd8"
    assert len(pub.events) == 1
    topic, key, evt = pub.events[0]
    assert topic == "frames.raw" and key == "cam-1"
    assert evt.model_dump()["redisKey"] == "frame:cam-1:1732870000100"
    assert worker.metrics().kept == 1


@pytest.mark.anyio
async def test_camera_worker_counts_drops_when_kafka_full() -> None:
    img = np.full((64, 64, 3), 100, dtype=np.uint8)
    cam = ActiveCamera("cam-1", "Gate", "online", "rtsp://localhost:8554/cam_cam-1_ai")
    store = FakeFrameStore()
    pub = FakePublisher(fail_full=True)
    worker = CameraWorker(
        cam,
        reader=FakeReader([CapturedFrame(img, 1732870000200, 64, 64, 1)]),
        motion_gate=MotionGate(),
        policy=AdaptiveSamplingPolicy(),
        frame_store=store,
        publisher=pub,
    )

    await worker.run_once()
    assert worker.metrics().dropped == 1
    assert worker.metrics().kept == 0
