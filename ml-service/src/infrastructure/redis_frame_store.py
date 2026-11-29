"""Redis frame store with TTL=600s and latency tracking."""

from __future__ import annotations

import time
from typing import Protocol, runtime_checkable

import redis.asyncio as aioredis

from src.core.metrics import REDIS_LATENCY


@runtime_checkable
class IFrameStore(Protocol):
    async def put(self, key: str, jpeg_bytes: bytes, ttl_seconds: int = 600) -> float: ...
    async def get(self, key: str) -> bytes | None: ...
    async def close(self) -> None: ...


class RedisFrameStore:
    """Stores encoded JPEG frames in Redis with SETEX and 600s default TTL."""

    def __init__(self, redis_client: aioredis.Redis) -> None:
        self._redis = redis_client

    async def put(self, key: str, jpeg_bytes: bytes, ttl_seconds: int = 600) -> float:
        t0 = time.perf_counter()
        await self._redis.setex(key, ttl_seconds, jpeg_bytes)
        elapsed_s = time.perf_counter() - t0
        REDIS_LATENCY.labels(operation="setex").observe(elapsed_s)
        return elapsed_s * 1000.0

    async def get(self, key: str) -> bytes | None:
        t0 = time.perf_counter()
        data = await self._redis.get(key)
        REDIS_LATENCY.labels(operation="get").observe(time.perf_counter() - t0)
        return data

    async def close(self) -> None:
        await self._redis.aclose()
