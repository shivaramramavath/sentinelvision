"""Liveness and readiness routes for ML service."""

import asyncio
import time
from collections.abc import Callable
from typing import Any, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from src.config.settings import Settings, get_settings
from src.core.exceptions.errors import MLServiceError
from src.infrastructure.kafka.client import check_kafka
from src.infrastructure.pinecone.client import check_pinecone
from src.infrastructure.redis.client import ping_redis


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: Literal["ml"]


router = APIRouter()


async def _measure_async(fn: Callable[[], Any]) -> dict[str, Any]:
    start = time.perf_counter()
    try:
        await fn()
        return {"ok": True, "latencyMs": round((time.perf_counter() - start) * 1000, 2)}
    except Exception as exc:
        return {
            "ok": False,
            "latencyMs": round((time.perf_counter() - start) * 1000, 2),
            "error": str(exc),
        }


async def _measure_sync(fn: Callable[[], Any]) -> dict[str, Any]:
    start = time.perf_counter()
    try:
        await asyncio.to_thread(fn)
        return {"ok": True, "latencyMs": round((time.perf_counter() - start) * 1000, 2)}
    except Exception as exc:
        return {
            "ok": False,
            "latencyMs": round((time.perf_counter() - start) * 1000, 2),
            "error": str(exc),
        }


@router.get("/health", response_model=HealthResponse)
async def get_health() -> HealthResponse:
    return HealthResponse(status="ok", service="ml")


@router.get("/ready")
async def get_ready(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> dict[str, Any]:
    redis_client = request.app.state.redis
    pinecone_client = request.app.state.pinecone

    redis_res, kafka_res, pinecone_res = await asyncio.gather(
        _measure_async(lambda: ping_redis(redis_client)),
        _measure_sync(lambda: check_kafka(settings.kafka_brokers)),
        _measure_sync(lambda: check_pinecone(pinecone_client, settings.pinecone_index_face)),
    )

    checks = {
        "redis": redis_res,
        "kafka": kafka_res,
        "pinecone": pinecone_res,
    }
    registry_errors: dict[str, str] = getattr(request.app.state, "registry_errors", {})
    if registry_errors:
        checks["models"] = {"ok": False, "errors": registry_errors}
    all_ok = all(item["ok"] for item in checks.values())
    if not all_ok:
        raise MLServiceError(
            "HEALTH_NOT_READY",
            "One or more ML dependencies are unhealthy",
            status_code=503,
            details={"checks": checks},
        )

    return {"status": "ok", "checks": checks}
