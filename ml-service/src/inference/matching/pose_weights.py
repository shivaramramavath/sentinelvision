"""Pose-agreement weight table omega in (0, 1] by pose-bin pair distance."""

from __future__ import annotations

DEFAULT_POSE_WEIGHTS: dict[tuple[str, str], float] = {
    ("frontal", "frontal"): 1.00,
    ("left", "left"): 1.00,
    ("right", "right"): 1.00,
    ("profile", "profile"): 1.00,
    ("back", "back"): 1.00,
    ("frontal", "left"): 0.88,
    ("frontal", "right"): 0.88,
    ("left", "profile"): 0.85,
    ("right", "profile"): 0.85,
    ("frontal", "profile"): 0.72,
    ("left", "right"): 0.70,
    ("profile", "back"): 0.65,
    ("left", "back"): 0.60,
    ("right", "back"): 0.60,
    ("frontal", "back"): 0.50,
}


class PoseWeightTable:
    """Returns pose-agreement weight omega in (0, 1] for a (query_bin, ref_bin) pair."""

    def __init__(
        self,
        weights: dict[tuple[str, str], float] | None = None,
        *,
        default_weight: float = 0.60,
    ) -> None:
        raw = weights or DEFAULT_POSE_WEIGHTS
        self._table: dict[tuple[str, str], float] = {}
        for (a, b), val in raw.items():
            clamped = min(1.0, max(1e-3, float(val)))
            na = a.strip().lower()
            nb = b.strip().lower()
            self._table[(na, nb)] = clamped
            self._table[(nb, na)] = clamped
        self._default = min(1.0, max(1e-3, float(default_weight)))

    def weight(self, query_pose: str, ref_pose: str) -> float:
        qa = query_pose.strip().lower() or "frontal"
        rb = ref_pose.strip().lower() or "frontal"
        if qa == rb:
            return self._table.get((qa, rb), 1.0)
        return self._table.get((qa, rb), self._default)
