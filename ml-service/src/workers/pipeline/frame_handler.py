"""BaseEventHandler (Template Method) and FrameEventHandler for Kafka messages."""

from __future__ import annotations

import json
import logging
from abc import ABC, abstractmethod
from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol, runtime_checkable

from pydantic import BaseModel

from src.core.types.events import FramesRawV1, validate_event
from src.inference.pipeline.base_pipeline import BasePipeline
from src.inference.pipeline.context import PipelineContext
from src.workers.pipeline.idempotency import IIdempotencyService

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class KafkaMessage:
    topic: str
    partition: int
    offset: int
    key: str | None
    value: bytes


@runtime_checkable
class IMessageHandler(Protocol):
    def handle(self, msg: KafkaMessage) -> None: ...


class BaseEventHandler(ABC):
    """Template Method: parse/validate -> claim idempotency -> process -> commit."""

    def __init__(
        self,
        idempotency: IIdempotencyService,
        *,
        commit_fn: Callable[[KafkaMessage], None] | None = None,
    ) -> None:
        self._idempotency = idempotency
        self._commit_fn = commit_fn

    def handle(self, msg: KafkaMessage) -> None:
        raw = json.loads(msg.value.decode("utf-8"))
        event = validate_event(msg.topic, raw)
        event_id = str(event.eventId)

        if not self._idempotency.claim(event_id):
            logger.info("Skipping duplicate event %s on %s", event_id, msg.topic)
            if self._commit_fn is not None:
                self._commit_fn(msg)
            return

        try:
            self.process(event, msg)
        except Exception:
            # Release claim so retries or DLQ reprocessing can re-attempt transient failures.
            self._idempotency.release(event_id)
            raise

        if self._commit_fn is not None:
            self._commit_fn(msg)

    @abstractmethod
    def process(self, event: BaseModel, msg: KafkaMessage) -> None:
        """Process a validated, idempotently-claimed event."""


class FrameEventHandler(BaseEventHandler):
    """Processes `frames.raw` events through the inference pipeline."""

    def __init__(
        self,
        idempotency: IIdempotencyService,
        pipeline: BasePipeline,
        *,
        commit_fn: Callable[[KafkaMessage], None] | None = None,
    ) -> None:
        super().__init__(idempotency, commit_fn=commit_fn)
        self._pipeline = pipeline

    def process(self, event: BaseModel, msg: KafkaMessage) -> None:
        if not isinstance(event, FramesRawV1):
            raise TypeError(f"Expected FramesRawV1, got {type(event).__name__}")
        ctx = PipelineContext(
            event_id=str(event.eventId),
            camera_id=event.cameraId,
            ts_ms=event.ts,
            data={
                "redis_key": event.redisKey,
                "frame_seq": event.seq,
                "width": event.width,
                "height": event.height,
                "kafka_topic": msg.topic,
            },
        )
        self._pipeline.run(ctx)
