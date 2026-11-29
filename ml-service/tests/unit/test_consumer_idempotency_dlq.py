"""Unit tests for KafkaConsumerAdapter, IdempotencyService, and RetryDlqHandler."""

from __future__ import annotations

import json
import uuid
from typing import Any

from src.inference.pipeline.base_pipeline import BasePipeline
from src.inference.pipeline.context import PipelineContext
from src.workers.pipeline.consumer import KafkaConsumerAdapter
from src.workers.pipeline.frame_handler import FrameEventHandler
from src.workers.pipeline.idempotency import IdempotencyService
from src.workers.pipeline.retry_dlq import RetryDlqHandler


class FakeRedis:
    def __init__(self) -> None:
        self.keys: dict[str, tuple[str, int | None]] = {}

    def set(self, key: str, value: str, *, nx: bool = False, ex: int | None = None) -> bool:
        if nx and key in self.keys:
            return False
        self.keys[key] = (value, ex)
        return True

    def delete(self, key: str) -> int:
        return 1 if self.keys.pop(key, None) is not None else 0


class FakePipeline(BasePipeline):
    def __init__(self, *, fail: bool = False) -> None:
        self.calls: list[str] = []
        self.fail = fail

    def run(self, ctx: PipelineContext) -> PipelineContext:
        self.calls.append(ctx.event_id)
        if self.fail:
            raise RuntimeError("transient pipeline failure")
        return ctx


class FakeRawMsg:
    def __init__(self, topic: str, key: bytes, value: bytes, offset: int) -> None:
        self._topic = topic
        self._key = key
        self._value = value
        self._offset = offset

    def error(self) -> None:
        return None

    def topic(self) -> str:
        return self._topic

    def partition(self) -> int:
        return 0

    def offset(self) -> int:
        return self._offset

    def key(self) -> bytes:
        return self._key

    def value(self) -> bytes:
        return self._value


class FakeConsumer:
    def __init__(self, messages: list[FakeRawMsg]) -> None:
        self._messages = list(messages)
        self.committed: list[int] = []

    def subscribe(self, topics: list[str], **kwargs: Any) -> None:
        del topics, kwargs

    def poll(self, timeout: float = 0.5) -> FakeRawMsg | None:
        del timeout
        return self._messages.pop(0) if self._messages else None

    def commit(self, *, message: FakeRawMsg, asynchronous: bool = False) -> None:
        del asynchronous
        self.committed.append(message.offset())

    def close(self) -> None:
        pass


class FakeDlqProducer:
    def __init__(self) -> None:
        self.produced: list[dict[str, Any]] = []

    def produce(self, *, topic: str, key: bytes | None, value: bytes) -> None:
        self.produced.append({"topic": topic, "key": key, "value": json.loads(value.decode())})

    def flush(self, timeout: float = 5.0) -> int:
        del timeout
        return 0


def test_duplicate_event_is_processed_once_and_committed() -> None:
    redis_fake = FakeRedis()
    idem = IdempotencyService(redis_fake)  # type: ignore[arg-type]
    pipeline = FakePipeline()
    handler = FrameEventHandler(idem, pipeline)
    dlq_prod = FakeDlqProducer()
    retry_dlq = RetryDlqHandler(
        dlq_producer=dlq_prod,
        base_backoff_seconds=0.0,
        sleep_fn=lambda _: None,
    )

    evt_id = str(uuid.uuid4())
    payload = json.dumps(
        {
            "schemaVersion": 1,
            "eventId": evt_id,
            "ts": 1732870000000,
            "cameraId": "cam-1",
            "seq": 1,
            "redisKey": "frame:cam-1:1732870000000",
            "width": 640,
            "height": 480,
        }
    ).encode()

    raw_consumer = FakeConsumer(
        [
            FakeRawMsg("frames.raw", b"cam-1", payload, 0),
            FakeRawMsg("frames.raw", b"cam-1", payload, 1),
        ]
    )
    adapter = KafkaConsumerAdapter(
        "localhost:9094",
        handler,
        retry_dlq,
        consumer_factory=lambda _cfg: raw_consumer,
    )
    assert adapter.config["group.id"] == "ml-pipeline"
    assert adapter.config["enable.auto.commit"] is False

    assert adapter.poll_once() is True
    assert adapter.poll_once() is True
    assert pipeline.calls == [evt_id]
    assert raw_consumer.committed == [0, 1]
    assert redis_fake.keys[f"evt:{evt_id}"][1] == 86_400


def test_poison_message_lands_in_dlq_after_3_retries_without_blocking() -> None:
    redis_fake = FakeRedis()
    idem = IdempotencyService(redis_fake)  # type: ignore[arg-type]
    pipeline = FakePipeline()
    handler = FrameEventHandler(idem, pipeline)
    dlq_prod = FakeDlqProducer()
    retry_dlq = RetryDlqHandler(
        dlq_producer=dlq_prod,
        max_attempts=3,
        base_backoff_seconds=0.0,
        sleep_fn=lambda _: None,
    )

    good_id = str(uuid.uuid4())
    good_payload = json.dumps(
        {
            "schemaVersion": 1,
            "eventId": good_id,
            "ts": 1732870000000,
            "cameraId": "cam-1",
            "seq": 2,
            "redisKey": "frame:cam-1:1732870000000",
            "width": 640,
            "height": 480,
        }
    ).encode()

    raw_consumer = FakeConsumer(
        [
            FakeRawMsg("frames.raw", b"cam-1", b"{not-valid-json", 0),
            FakeRawMsg("frames.raw", b"cam-1", good_payload, 1),
        ]
    )
    adapter = KafkaConsumerAdapter(
        "localhost:9094",
        handler,
        retry_dlq,
        consumer_factory=lambda _cfg: raw_consumer,
    )

    assert adapter.poll_once() is True
    assert adapter.poll_once() is True
    assert len(dlq_prod.produced) == 1
    assert dlq_prod.produced[0]["topic"] == "frames.raw.dlq"
    assert dlq_prod.produced[0]["value"]["attempts"] == 3
    assert pipeline.calls == [good_id]
    assert raw_consumer.committed == [0, 1]
