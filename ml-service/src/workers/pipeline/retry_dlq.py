"""Retry with exponential backoff and dead-letter queue (DLQ) publisher."""

from __future__ import annotations

import json
import logging
import time
from collections.abc import Callable
from typing import Any

from confluent_kafka import Producer

logger = logging.getLogger(__name__)


class RetryDlqHandler:
    """Executes handler logic with bounded retries, then routes poison messages to `.dlq`."""

    def __init__(
        self,
        *,
        dlq_producer: Any | None = None,
        brokers: str = "localhost:9094",
        max_attempts: int = 3,
        base_backoff_seconds: float = 0.05,
        sleep_fn: Callable[[float], None] = time.sleep,
    ) -> None:
        self._max_attempts = max(1, max_attempts)
        self._base_backoff = base_backoff_seconds
        self._sleep = sleep_fn
        self._producer = dlq_producer or Producer(
            {
                "bootstrap.servers": ",".join(
                    b.strip() for b in brokers.split(",") if b.strip()
                ),
                "acks": "all",
            }
        )

    def execute_with_retry(
        self,
        *,
        topic: str,
        key: str | None,
        raw_value: bytes,
        fn: Callable[[], None],
    ) -> bool:
        """Return True if `fn` succeeded; False if sent to DLQ after max_attempts."""
        last_exc: Exception | None = None
        for attempt in range(1, self._max_attempts + 1):
            try:
                fn()
                return True
            except Exception as exc:
                last_exc = exc
                logger.warning(
                    "Attempt %d/%d failed for topic=%s key=%s: %s",
                    attempt,
                    self._max_attempts,
                    topic,
                    key,
                    exc,
                )
                if attempt < self._max_attempts:
                    self._sleep(self._base_backoff * (2 ** (attempt - 1)))

        self.send_to_dlq(
            topic=topic,
            key=key,
            raw_value=raw_value,
            error=str(last_exc) if last_exc else "unknown error",
            attempts=self._max_attempts,
        )
        return False

    def send_to_dlq(
        self,
        *,
        topic: str,
        key: str | None,
        raw_value: bytes,
        error: str,
        attempts: int,
    ) -> None:
        dlq_topic = f"{topic}.dlq"
        envelope = {
            "originalTopic": topic,
            "key": key,
            "error": error,
            "attempts": attempts,
            "failedAtMs": int(time.time() * 1000),
            "payload": raw_value.decode("utf-8", errors="replace"),
        }
        self._producer.produce(
            topic=dlq_topic,
            key=key.encode("utf-8") if key else None,
            value=json.dumps(envelope, separators=(",", ":")).encode("utf-8"),
        )
        self._producer.flush(5.0)
        logger.error("Sent poison message to %s (attempts=%d): %s", dlq_topic, attempts, error)

    def close(self) -> None:
        self._producer.flush(5.0)
