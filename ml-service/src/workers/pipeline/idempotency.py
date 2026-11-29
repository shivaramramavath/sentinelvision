"""Redis SET NX idempotency service for Kafka event consumption."""

from __future__ import annotations

from typing import Protocol, runtime_checkable

import redis


@runtime_checkable
class IIdempotencyService(Protocol):
    def claim(self, event_id: str) -> bool: ...
    def release(self, event_id: str) -> None: ...


class IdempotencyService:
    """Claims event IDs via Redis `SET evt:{eventId} 1 NX EX 86400`."""

    def __init__(self, redis_client: redis.Redis, *, ttl_seconds: int = 86_400) -> None:
        self._redis = redis_client
        self._ttl_seconds = ttl_seconds

    @staticmethod
    def key_for(event_id: str) -> str:
        return f"evt:{event_id}"

    def claim(self, event_id: str) -> bool:
        result = self._redis.set(self.key_for(event_id), "1", nx=True, ex=self._ttl_seconds)
        return bool(result)

    def release(self, event_id: str) -> None:
        self._redis.delete(self.key_for(event_id))
