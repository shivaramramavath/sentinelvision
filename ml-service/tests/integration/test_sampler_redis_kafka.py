"""Live Redis + Kafka integration tests for Phase 35 sampler acceptance criteria."""

from __future__ import annotations

import json
import uuid

import httpx
import numpy as np
import pytest
import redis.asyncio as aioredis
from confluent_kafka import Consumer

from src.infrastructure.kafka_producer import KafkaProducerAdapter
from src.infrastructure.redis_frame_store import RedisFrameStore
from src.workers.sampler.camera_registry import (
    ActiveCamera,
    CameraDiscoveryClient,
    CameraRegistry,
)
from src.workers.sampler.frame_store import CameraWorker
from src.workers.sampler.motion_gate import MotionGate
from src.workers.sampler.sampling_policy import AdaptiveSamplingPolicy
from src.workers.sampler.stream_reader import CapturedFrame


class SequenceReader:
    def __init__(self, frames: list[CapturedFrame]) -> None:
        self._frames = list(frames)

    async def read_frame(self) -> CapturedFrame | None:
        return self._frames.pop(0) if self._frames else None

    async def close(self) -> None:
        pass


@pytest.mark.anyio
async def test_live_redis_and_kafka_frame_flow_and_ttl() -> None:
    redis_client = aioredis.from_url("redis://127.0.0.1:6379/14")
    try:
        await redis_client.ping()
    except Exception:
        pytest.skip("Local Redis on 127.0.0.1:6379 not reachable")

    store = RedisFrameStore(redis_client)
    pub = KafkaProducerAdapter("localhost:9094", max_queue_messages=50)
    cam_id = f"test-cam-{uuid.uuid4().hex[:8]}"
    ts_ms = 1_732_870_100_000
    img = np.full((64, 64, 3), 120, dtype=np.uint8)

    consumer = Consumer(
        {
            "bootstrap.servers": "localhost:9094",
            "group.id": f"sampler-it-{uuid.uuid4().hex[:8]}",
            "auto.offset.reset": "latest",
        }
    )
    consumer.subscribe(["frames.raw"])
    # Trigger partition assignment before producing.
    for _ in range(10):
        consumer.poll(0.2)

    cam = ActiveCamera(cam_id, "Test Cam", "online", f"rtsp://localhost:8554/cam_{cam_id}_ai")
    worker = CameraWorker(
        cam,
        reader=SequenceReader([CapturedFrame(img, ts_ms, 64, 64, 1)]),
        motion_gate=MotionGate(),
        policy=AdaptiveSamplingPolicy(),
        frame_store=store,
        publisher=pub,
        ttl_seconds=600,
    )

    try:
        await worker.run_once()
        pub.flush(5.0)

        expected_key = f"frame:{cam_id}:{ts_ms}"
        stored_bytes = await store.get(expected_key)
        ttl = await redis_client.ttl(expected_key)
        assert stored_bytes is not None and stored_bytes[:2] == b"\xff\xd8"
        assert 590 <= ttl <= 600

        found = None
        for _ in range(25):
            msg = consumer.poll(0.3)
            if msg is None or msg.error():
                continue
            if msg.key() == cam_id.encode("utf-8"):
                found = json.loads(msg.value().decode("utf-8"))
                break
        assert found is not None
        assert found["cameraId"] == cam_id
        assert found["redisKey"] == expected_key
    finally:
        consumer.close()
        pub.close()
        await redis_client.delete(f"frame:{cam_id}:{ts_ms}")
        await store.close()


@pytest.mark.anyio
async def test_paused_kafka_causes_drops_not_memory_growth() -> None:
    redis_client = aioredis.from_url("redis://127.0.0.1:6379/14")
    store = RedisFrameStore(redis_client)
    # Point to an unreachable/paused Kafka port with tiny bounded queue=2.
    pub = KafkaProducerAdapter("127.0.0.1:19092", max_queue_messages=2)
    cam_id = f"paused-cam-{uuid.uuid4().hex[:8]}"
    cam = ActiveCamera(cam_id, "Paused", "online", f"rtsp://localhost:8554/cam_{cam_id}_ai")

    frames = [
        CapturedFrame(
            np.full((64, 64, 3), (i * 40) % 255, dtype=np.uint8),
            1_732_870_200_000 + i * 600,
            64,
            64,
            i + 1,
        )
        for i in range(6)
    ]
    worker = CameraWorker(
        cam,
        reader=SequenceReader(frames),
        motion_gate=MotionGate(threshold=12.0, keepalive_seconds=0.0),
        policy=AdaptiveSamplingPolicy(min_fps=8.0, max_fps=8.0),
        frame_store=store,
        publisher=pub,
        kafka_backpressure_threshold=2,
    )
    try:
        import asyncio

        for _ in frames:
            await worker.run_once()
            await asyncio.sleep(0.15)
        assert pub.queue_length() <= 2
        assert worker.metrics().dropped >= 3
    finally:
        for f in frames:
            await redis_client.delete(f"frame:{cam_id}:{f.ts_ms}")
        await store.close()


@pytest.mark.anyio
async def test_unconsented_camera_is_never_sampled() -> None:
    def handler(_req: httpx.Request) -> httpx.Response:
        return httpx.Response(
            200,
            json=[
                {
                    "id": "cam-no-consent",
                    "name": "NoConsent",
                    "status": "online",
                    "aiEligible": False,
                }
            ],
        )

    client = httpx.AsyncClient(transport=httpx.MockTransport(handler))
    discovery = CameraDiscoveryClient("http://localhost:4000", "tok", http_client=client)
    started: list[str] = []

    def factory(cam: ActiveCamera) -> CameraWorker:
        started.append(cam.id)
        raise AssertionError("Should never create worker for unconsented camera")

    registry = CameraRegistry(discovery, factory, max_cameras=4)
    await registry.sync_from_api()
    assert started == []
    assert registry.active_camera_ids == []
    await client.aclose()
