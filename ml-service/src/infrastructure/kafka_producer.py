"""Kafka event publisher adapter with schema validation and bounded queue."""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from typing import Any, Protocol, runtime_checkable

from confluent_kafka import Producer
from pydantic import BaseModel

from src.core.types.events import validate_event

logger = logging.getLogger(__name__)


class KafkaQueueFullError(RuntimeError):
    """Raised when the bounded Kafka producer queue cannot accept more messages."""


@runtime_checkable
class IEventPublisher(Protocol):
    """Port for publishing validated domain/integration events."""

    def publish(
        self,
        topic: str,
        key: str,
        value: BaseModel,
        headers: dict[str, str] | None = None,
    ) -> None: ...

    def queue_length(self) -> int: ...

    def flush(self, timeout: float = 5.0) -> int: ...

    def close(self) -> None: ...


class KafkaProducerAdapter:
    """Idempotent confluent-kafka producer with schema validation and bounded queue."""

    def __init__(
        self,
        brokers: str,
        *,
        max_queue_messages: int = 500,
        client_id: str = "sentinelvision-sampler",
        producer_factory: Callable[[dict[str, Any]], Any] | None = None,
    ) -> None:
        self._max_queue_messages = max(1, max_queue_messages)
        self._config: dict[str, Any] = {
            "bootstrap.servers": ",".join(b.strip() for b in brokers.split(",") if b.strip()),
            "client.id": client_id,
            "enable.idempotence": True,
            "acks": "all",
            "retries": 5,
            "linger.ms": 5,
            "queue.buffering.max.messages": self._max_queue_messages,
        }
        factory = producer_factory or Producer
        self._producer = factory(self._config)
        self._delivery_errors: int = 0

    @property
    def config(self) -> dict[str, Any]:
        return dict(self._config)

    @property
    def delivery_errors(self) -> int:
        return self._delivery_errors

    def queue_length(self) -> int:
        return int(len(self._producer))

    def _on_delivery(self, err: Any, _msg: Any) -> None:
        if err is not None:
            self._delivery_errors += 1
            logger.warning("Kafka delivery failed: %s", err)

    def publish(
        self,
        topic: str,
        key: str,
        value: BaseModel,
        headers: dict[str, str] | None = None,
    ) -> None:
        raw_payload = value.model_dump(mode="json")
        validated = validate_event(topic, raw_payload)
        encoded = json.dumps(validated.model_dump(mode="json"), separators=(",", ":")).encode(
            "utf-8"
        )

        # Drain completed delivery callbacks before checking queue capacity.
        self._producer.poll(0)
        if len(self._producer) >= self._max_queue_messages:
            raise KafkaQueueFullError(
                f"Kafka producer queue full ({len(self._producer)}/{self._max_queue_messages})"
            )

        kafka_headers = [(k, v.encode("utf-8")) for k, v in headers.items()] if headers else None
        try:
            self._producer.produce(
                topic=topic,
                key=key.encode("utf-8"),
                value=encoded,
                headers=kafka_headers,
                on_delivery=self._on_delivery,
            )
        except BufferError as exc:
            raise KafkaQueueFullError("Kafka producer internal buffer is full") from exc
        self._producer.poll(0)

    def flush(self, timeout: float = 5.0) -> int:
        return int(self._producer.flush(timeout))

    def close(self) -> None:
        self.flush(timeout=5.0)
