"""Manual-commit Kafka consumer adapter with rebalance handling and DLQ routing."""

from __future__ import annotations

import logging
from collections.abc import Callable
from typing import Any

from confluent_kafka import Consumer, KafkaError

from src.workers.pipeline.frame_handler import IMessageHandler, KafkaMessage
from src.workers.pipeline.retry_dlq import RetryDlqHandler

logger = logging.getLogger(__name__)


class KafkaConsumerAdapter:
    """Consumes `frames.raw` in group `ml-pipeline` with manual commits after handling."""

    def __init__(
        self,
        brokers: str,
        handler: IMessageHandler,
        retry_dlq: RetryDlqHandler,
        *,
        topics: list[str] | None = None,
        group_id: str = "ml-pipeline",
        consumer_factory: Callable[[dict[str, Any]], Any] | None = None,
        on_partitions_revoked: Callable[[list[Any]], None] | None = None,
    ) -> None:
        self._handler = handler
        self._retry_dlq = retry_dlq
        self._topics = topics or ["frames.raw"]
        self._on_partitions_revoked = on_partitions_revoked
        self._running = False
        self._config: dict[str, Any] = {
            "bootstrap.servers": ",".join(b.strip() for b in brokers.split(",") if b.strip()),
            "group.id": group_id,
            "enable.auto.commit": False,
            "auto.offset.reset": "earliest",
        }
        factory = consumer_factory or Consumer
        self._consumer = factory(self._config)
        self._raw_messages: dict[tuple[str, int, int], Any] = {}

    @property
    def config(self) -> dict[str, Any]:
        return dict(self._config)

    def _on_assign(self, _consumer: Any, partitions: list[Any]) -> None:
        logger.info("Kafka partitions assigned: %s", partitions)

    def _on_revoke(self, _consumer: Any, partitions: list[Any]) -> None:
        logger.info("Kafka partitions revoked: %s", partitions)
        if self._on_partitions_revoked is not None:
            self._on_partitions_revoked(partitions)

    def commit_message(self, msg: KafkaMessage) -> None:
        raw = self._raw_messages.pop((msg.topic, msg.partition, msg.offset), None)
        if raw is not None:
            self._consumer.commit(message=raw, asynchronous=False)

    def poll_once(self, timeout_seconds: float = 0.5) -> bool:
        raw = self._consumer.poll(timeout_seconds)
        if raw is None:
            return False
        if raw.error():
            if raw.error().code() != KafkaError._PARTITION_EOF:
                logger.warning("Kafka consumer error: %s", raw.error())
            return False

        key_bytes = raw.key()
        msg = KafkaMessage(
            topic=raw.topic(),
            partition=raw.partition(),
            offset=raw.offset(),
            key=key_bytes.decode("utf-8") if key_bytes else None,
            value=raw.value() or b"",
        )
        self._raw_messages[(msg.topic, msg.partition, msg.offset)] = raw

        succeeded = self._retry_dlq.execute_with_retry(
            topic=msg.topic,
            key=msg.key,
            raw_value=msg.value,
            fn=lambda: self._handler.handle(msg),
        )
        if not succeeded:
            # Poison message routed to .dlq; commit offset so partition never blocks.
            self.commit_message(msg)
        else:
            # Ensure commit if handler didn't commit via callback.
            self.commit_message(msg)
        return True

    def run_forever(self) -> None:
        self._running = True
        self._consumer.subscribe(
            self._topics,
            on_assign=self._on_assign,
            on_revoke=self._on_revoke,
        )
        try:
            while self._running:
                self.poll_once(0.5)
        finally:
            self._consumer.close()

    def stop(self) -> None:
        self._running = False
