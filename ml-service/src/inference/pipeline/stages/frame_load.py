"""FrameLoadStage: fetches JPEG frame from Redis and decodes it into ctx.frame."""

from __future__ import annotations

import logging
from typing import Protocol, runtime_checkable

import cv2
import numpy as np

from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage

logger = logging.getLogger(__name__)


@runtime_checkable
class ISyncFrameReader(Protocol):
    def get(self, key: str) -> bytes | None: ...


class FrameLoadStage(Stage):
    """Loads JPEG bytes from Redis by `redis_key`; skips and logs if expired."""

    name = "frame_load"

    def __init__(self, redis_client: ISyncFrameReader) -> None:
        self._redis = redis_client

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.frame is not None:
            return ctx

        redis_key = ctx.data.get("redis_key")
        if not redis_key:
            logger.warning(
                "Skipping event %s for camera=%s: missing redis_key",
                ctx.event_id,
                ctx.camera_id,
            )
            ctx.data["skip"] = True
            return ctx

        raw = self._redis.get(str(redis_key))
        if raw is None:
            logger.info(
                "Frame expired or missing in Redis (%s); skipping event=%s camera=%s",
                redis_key,
                ctx.event_id,
                ctx.camera_id,
            )
            ctx.data["skip"] = True
            return ctx

        arr = np.frombuffer(raw, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            logger.warning(
                "Failed to decode JPEG for key=%s; skipping event=%s camera=%s",
                redis_key,
                ctx.event_id,
                ctx.camera_id,
            )
            ctx.data["skip"] = True
            return ctx

        ctx.frame = frame
        ctx.data["skip"] = False
        return ctx
