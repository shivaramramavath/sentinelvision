"""Gap-aware camera plausibility with clock-offset correction and haversine/topology bounds."""

from __future__ import annotations

import logging
import math
from typing import Protocol, runtime_checkable

from pydantic import BaseModel

from src.inference.matching.base_scorer import BaseScorer, ScoreResult
from src.inference.matching.context_cache import ContextCache

logger = logging.getLogger(__name__)


class PlausibilityInput(BaseModel):
    prev_camera: str | None = None
    prev_ts: int | None = None
    cam: str
    ts: int
    reporter_point: tuple[float, float] | None = None
    reporter_ts: int | None = None


@runtime_checkable
class IPlausibility(Protocol):
    def score(self, x: PlausibilityInput) -> tuple[float, str]: ...


def haversine_meters(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance in meters between two WGS84 points."""
    r = 6_371_000.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a)))


class HardLogNormalPlausibility:
    """Hard speed bound (< d/3.0 -> 0), log-normal walking model, and long-gap neutral prior."""

    def __init__(
        self,
        context_cache: ContextCache,
        *,
        max_speed_mps: float = 3.0,
        walking_speed_mps: float = 1.4,
        sigma: float = 0.6,
        gap_factor: float = 3.0,
        enabled: bool = True,
    ) -> None:
        self._ctx = context_cache
        self._max_speed_mps = max_speed_mps
        self._walking_speed_mps = walking_speed_mps
        self._sigma = sigma
        self._gap_factor = gap_factor
        self._enabled = enabled

    def _log_normal(self, t_star: float, distance_m: float) -> float:
        expected_sec = max(1.0, distance_m) / self._walking_speed_mps
        z = (math.log(max(1e-3, t_star)) - math.log(expected_sec)) / self._sigma
        return float(math.exp(-0.5 * z * z))

    def score(self, x: PlausibilityInput) -> tuple[float, str]:
        if not self._enabled:
            return 0.5, "plausibility_disabled"

        cam_ctx = self._ctx.get_camera(x.cam)
        if cam_ctx is None:
            logger.info("missing_context camera=%s", x.cam)
            return 0.5, "missing_context"

        if x.prev_camera is not None and x.prev_ts is not None:
            prev_ctx = self._ctx.get_camera(x.prev_camera)
            if prev_ctx is None:
                logger.info("missing_context prev_camera=%s", x.prev_camera)
                return 0.5, "missing_context"

            t_star = ((x.ts - x.prev_ts) + (cam_ctx.offset_ms - prev_ctx.offset_ms)) / 1000.0
            if x.prev_camera == x.cam:
                if t_star < -5.0:
                    return 0.0, "impossible_transition"
                return 1.0, "same_camera"

            d = haversine_meters(prev_ctx.lat, prev_ctx.lng, cam_ctx.lat, cam_ctx.lng)
            if t_star < (d / self._max_speed_mps):
                return 0.0, "impossible_transition"

            edge = self._ctx.get_topology_edge(x.prev_camera, x.cam)
            max_travel = edge.max_sec if (edge is not None and edge.max_sec > 0.0) else max(
                60.0, d / 0.8
            )
            if t_star > max_travel * self._gap_factor:
                return 0.5, "long_gap_neutral"

            return self._log_normal(t_star, d), "plausible_walk"

        if x.reporter_point is not None and x.reporter_ts is not None:
            d = haversine_meters(
                x.reporter_point[0], x.reporter_point[1], cam_ctx.lat, cam_ctx.lng
            )
            t_star = ((x.ts - x.reporter_ts) + cam_ctx.offset_ms) / 1000.0
            if t_star < (d / self._max_speed_mps):
                return 0.0, "impossible_transition"
            if t_star > max(60.0, d / 0.8) * self._gap_factor:
                return 0.5, "long_gap_neutral"
            return 0.4 + 0.6 * self._log_normal(t_star, d), "reporter_prior"

        logger.info("missing_context camera=%s reason=no_prior_sighting_or_reporter", x.cam)
        return 0.5, "missing_context"


class PlausibilityScorer(BaseScorer):
    """BaseScorer wrapper around an interchangeable IPlausibility strategy."""

    name = "plausibility_scorer"

    def __init__(self, strategy: IPlausibility) -> None:
        self._strategy = strategy

    def score(self, x: PlausibilityInput) -> ScoreResult:
        val, reason = self._strategy.score(x)
        return ScoreResult(
            score=val,
            explanation={"reason": reason, "cam": x.cam, "prevCamera": x.prev_camera},
        )
