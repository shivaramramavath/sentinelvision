"""Redis client helper for ML service."""

import redis.asyncio as aioredis

from src.config.settings import Settings


def create_redis_client(settings: Settings) -> aioredis.Redis:
    return aioredis.from_url(settings.redis_url, socket_connect_timeout=2, socket_timeout=2)


async def ping_redis(client: aioredis.Redis) -> None:
    pong = await client.ping()
    if not pong:
        raise RuntimeError("Redis PING returned falsy response")
