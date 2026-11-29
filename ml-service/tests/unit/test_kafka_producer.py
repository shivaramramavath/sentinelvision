"""Unit tests for KafkaProducerAdapter and FrameEvent schema validation."""

from __future__ import annotations

import json
import uuid
from typing import Any

import pytest
from pydantic import ValidationError

from src.core.types.events import FramesRawV1
from src.infrastructure.kafka_producer import KafkaProducerAdapter, KafkaQueueFullError


class FakeProducer:
    def __init__(self, config: dict[str, Any]) -> None:
        self.config = config
        self.messages: list[dict[str, Any]] = []
        self.queued = 0
        self.raise_buffer_error = False
        self.flushed = False

    def __len__(self) -> int:
        return self.queued

    def poll(self, timeout: float = 0) -> int:
        return 0

    def produce(
        self,
        *,
        topic: str,
        key: bytes,
        value: bytes,
        headers: list[tuple[str, bytes]] | None = None,
        on_delivery: Any = None,
    ) -> None:
        if self.raise_buffer_error:
            raise BufferError("Local: Queue full")
        self.messages.append(
            {"topic": topic, "key": key, "value": value, "headers": headers}
        )
        self.queued += 1

    def flush(self, timeout: float = 5.0) -> int:
        self.flushed = True
        self.queued = 0
        return 0


def test_kafka_producer_configures_idempotence_and_acks_all() -> None:
    holder: dict[str, FakeProducer] = {}

    def factory(cfg: dict[str, Any]) -> FakeProducer:
        p = FakeProducer(cfg)
        holder["p"] = p
        return p

    adapter = KafkaProducerAdapter(
        "localhost:9094",
        max_queue_messages=250,
        producer_factory=factory,
    )
    assert adapter.config["enable.idempotence"] is True
    assert adapter.config["acks"] == "all"
    assert adapter.config["queue.buffering.max.messages"] == 250
    assert holder["p"].config["bootstrap.servers"] == "localhost:9094"


def test_kafka_producer_validates_and_keys_by_camera_id() -> None:
    holder: dict[str, FakeProducer] = {}
    adapter = KafkaProducerAdapter(
        "localhost:9094",
        producer_factory=lambda cfg: holder.setdefault("p", FakeProducer(cfg)),
    )

    evt = FramesRawV1(
        schemaVersion=1,
        eventId=uuid.uuid4(),
        ts=1732870000123,
        cameraId="cam-1",
        seq=42,
        redisKey="frame:cam-1:1732870000123",
        width=1280,
        height=720,
    )
    adapter.publish("frames.raw", "cam-1", evt, headers={"x-source": "sampler"})

    assert len(holder["p"].messages) == 1
    msg = holder["p"].messages[0]
    assert msg["topic"] == "frames.raw"
    assert msg["key"] == b"cam-1"
    decoded = json.loads(msg["value"].decode("utf-8"))
    assert decoded["cameraId"] == "cam-1"
    assert decoded["redisKey"] == "frame:cam-1:1732870000123"
    assert msg["headers"] == [("x-source", b"sampler")]


def test_kafka_producer_rejects_invalid_payload_before_sending() -> None:
    from pydantic import BaseModel

    class BadPayload(BaseModel):
        cameraId: str = "cam-1"

    holder: dict[str, FakeProducer] = {}
    adapter = KafkaProducerAdapter(
        "localhost:9094",
        producer_factory=lambda cfg: holder.setdefault("p", FakeProducer(cfg)),
    )

    with pytest.raises(ValidationError):
        adapter.publish("frames.raw", "cam-1", BadPayload())
    assert len(holder["p"].messages) == 0


def test_kafka_producer_raises_queue_full_on_bounded_limit() -> None:
    holder: dict[str, FakeProducer] = {}
    adapter = KafkaProducerAdapter(
        "localhost:9094",
        max_queue_messages=2,
        producer_factory=lambda cfg: holder.setdefault("p", FakeProducer(cfg)),
    )
    holder["p"].queued = 2

    evt = FramesRawV1(
        schemaVersion=1,
        eventId=uuid.uuid4(),
        ts=1732870000123,
        cameraId="cam-1",
        seq=1,
        redisKey="frame:cam-1:1732870000123",
        width=640,
        height=480,
    )
    with pytest.raises(KafkaQueueFullError):
        adapter.publish("frames.raw", "cam-1", evt)
