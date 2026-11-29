"""Per-camera Welford running statistics in Redis for score normalisation.

Non-match sample definition:
1. Live inference: a track's top-1 similarity is below `non_match_ceiling` (default 0.55).
2. Offline evaluation harness: any score against a case not annotated as present
   in the current clip (`case_id not in present_case_ids`).
Only scalar Welford statistics (`n`, `mean`, `m2`) are persisted in Redis.
"""

from __future__ import annotations

import math
from typing import Any, Protocol, runtime_checkable


@runtime_checkable
class ICameraStats(Protocol):
    def update(self, camera_id: str, modality: str, value: float) -> None: ...

    def normalise(
        self, camera_id: str, modality: str, value: float
    ) -> tuple[float | None, bool]: ...


def is_non_match_sample(
    score: float,
    *,
    non_match_ceiling: float = 0.55,
    present_case_ids: set[str] | None = None,
    candidate_case_id: str | None = None,
) -> bool:
    """Return True if a score qualifies as a non-match background sample."""
    if present_case_ids is not None and candidate_case_id is not None:
        return candidate_case_id not in present_case_ids
    return score < non_match_ceiling


class RedisCameraStats:
    """Maintains Welford (n, mean, m2) per (cameraId, modality) in Redis hashes."""

    def __init__(self, redis_client: Any, *, min_samples: int = 200) -> None:
        self._redis = redis_client
        self._min_samples = max(2, min_samples)

    @staticmethod
    def key_for(camera_id: str, modality: str) -> str:
        return f"stats:{camera_id}:{modality}"

    def _read_stats(self, key: str) -> tuple[int, float, float]:
        raw = self._redis.hgetall(key) or {}
        if not raw:
            return 0, 0.0, 0.0
        # Handle both bytes (redis-py default) and str keys/values.
        decoded = {
            (k.decode("utf-8") if isinstance(k, bytes) else str(k)): (
                v.decode("utf-8") if isinstance(v, bytes) else str(v)
            )
            for k, v in raw.items()
        }
        n = int(float(decoded.get("n", 0)))
        mean = float(decoded.get("mean", 0.0))
        m2 = float(decoded.get("m2", 0.0))
        return n, mean, m2

    def update(self, camera_id: str, modality: str, value: float) -> None:
        key = self.key_for(camera_id, modality)
        n, mean, m2 = self._read_stats(key)
        n_new = n + 1
        delta = value - mean
        mean_new = mean + delta / n_new
        delta2 = value - mean_new
        m2_new = m2 + delta * delta2
        self._redis.hset(
            key,
            mapping={
                "n": str(n_new),
                "mean": repr(mean_new),
                "m2": repr(m2_new),
            },
        )

    def get_summary(self, camera_id: str, modality: str) -> tuple[int, float, float]:
        n, mean, m2 = self._read_stats(self.key_for(camera_id, modality))
        if n < 2:
            return n, mean, 0.0
        sigma = math.sqrt(max(0.0, m2 / (n - 1)))
        return n, mean, sigma

    def normalise(
        self, camera_id: str, modality: str, value: float
    ) -> tuple[float | None, bool]:
        n, mean, sigma = self.get_summary(camera_id, modality)
        if n < self._min_samples:
            return None, True
        if sigma <= 1e-6:
            return 0.0, False
        return (value - mean) / sigma, False
