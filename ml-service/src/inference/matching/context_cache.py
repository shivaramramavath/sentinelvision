"""ML ContextCache reading ctx:cameras, ctx:topology, and lastsighting:{caseId} from Redis."""

from __future__ import annotations

import json
import logging
from dataclasses import dataclass
from typing import Any

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class CameraContext:
    camera_id: str
    lat: float
    lng: float
    offset_ms: int = 0


@dataclass(frozen=True)
class TopologyEdge:
    from_camera: str
    to_camera: str
    min_sec: float
    max_sec: float


@dataclass(frozen=True)
class LastSighting:
    camera_id: str
    ts_ms: int


class ContextCache:
    """Reads camera coordinates, clock offsets, topology, and last sightings from Redis only."""

    def __init__(self, redis_client: Any) -> None:
        self._redis = redis_client

    def get_camera(self, camera_id: str) -> CameraContext | None:
        raw = self._redis.hget("ctx:cameras", camera_id)
        if raw is None:
            logger.info("missing_context camera=%s key=ctx:cameras", camera_id)
            return None
        text = raw.decode("utf-8") if isinstance(raw, bytes) else str(raw)
        data = json.loads(text)
        if "lat" not in data or "lng" not in data:
            logger.info("missing_context camera=%s reason=missing_coords", camera_id)
            return None
        return CameraContext(
            camera_id=camera_id,
            lat=float(data["lat"]),
            lng=float(data["lng"]),
            offset_ms=int(data.get("offsetMs", data.get("clockOffsetMs", 0)) or 0),
        )

    def get_topology_edge(self, from_cam: str, to_cam: str) -> TopologyEdge | None:
        raw = self._redis.get("ctx:topology")
        if raw is None:
            logger.info("missing_context key=ctx:topology")
            return None
        text = raw.decode("utf-8") if isinstance(raw, bytes) else str(raw)
        items = json.loads(text)
        for item in items:
            src = str(item.get("from") or item.get("fromCamera") or "")
            dst = str(item.get("to") or item.get("toCamera") or "")
            if src == from_cam and dst == to_cam:
                return TopologyEdge(
                    from_camera=src,
                    to_camera=dst,
                    min_sec=float(item.get("minSec", item.get("minTravelSec", 0.0))),
                    max_sec=float(item.get("maxSec", item.get("maxTravelSec", 0.0))),
                )
        return None

    def get_last_sighting(self, case_id: str) -> LastSighting | None:
        raw = self._redis.get(f"lastsighting:{case_id}")
        if raw is None:
            return None
        text = raw.decode("utf-8") if isinstance(raw, bytes) else str(raw)
        data = json.loads(text)
        return LastSighting(camera_id=str(data["cameraId"]), ts_ms=int(data["ts"]))
