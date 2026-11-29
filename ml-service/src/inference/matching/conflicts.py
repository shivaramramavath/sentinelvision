"""ConflictDetector: flags other_case_match and simultaneous_elsewhere conflicts."""

from __future__ import annotations

from src.inference.matching.base_scorer import BaseScorer, ScoreResult
from src.inference.matching.context_cache import ContextCache
from src.inference.matching.plausibility import haversine_meters


class ConflictDetector(BaseScorer):
    """Detects competing case matches on the same track and impossible concurrent sightings."""

    name = "conflict_detector"

    def __init__(
        self,
        *,
        context_cache: ContextCache | None = None,
        alert_threshold: float = 0.45,
        max_speed_mps: float = 3.0,
    ) -> None:
        self._ctx = context_cache
        self._alert_threshold = alert_threshold
        self._max_speed_mps = max_speed_mps

    def detect(
        self,
        *,
        target_case_id: str,
        case_probabilities: dict[str, float],
        camera_id: str,
        now_ts_ms: int,
    ) -> list[str]:
        conflicts: list[str] = []

        # 1. Another case also exceeds the alert threshold on this same track.
        for cid, prob in case_probabilities.items():
            if cid != target_case_id and float(prob) >= self._alert_threshold:
                conflicts.append("other_case_match")
                break

        # 2. Redis shows a recent sighting of the same case at a distant camera at the same time.
        if self._ctx is not None:
            last = self._ctx.get_last_sighting(target_case_id)
            if last is not None and last.camera_id != camera_id:
                cam_now = self._ctx.get_camera(camera_id)
                cam_prev = self._ctx.get_camera(last.camera_id)
                if cam_now is not None and cam_prev is not None:
                    d = haversine_meters(cam_prev.lat, cam_prev.lng, cam_now.lat, cam_now.lng)
                    t_star = (
                        abs(now_ts_ms - last.ts_ms)
                        + abs(cam_now.offset_ms - cam_prev.offset_ms)
                    ) / 1000.0
                    if d > 50.0 and t_star < (d / self._max_speed_mps):
                        conflicts.append("simultaneous_elsewhere")

        return conflicts

    def score(
        self,
        *,
        target_case_id: str,
        case_probabilities: dict[str, float],
        camera_id: str,
        now_ts_ms: int,
    ) -> ScoreResult:
        flags = self.detect(
            target_case_id=target_case_id,
            case_probabilities=case_probabilities,
            camera_id=camera_id,
            now_ts_ms=now_ts_ms,
        )
        return ScoreResult(
            score=0.0 if flags else 1.0,
            explanation={"conflicts": flags},
        )
