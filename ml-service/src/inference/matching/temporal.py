"""Temporal consistency scorer across a track's scored frames."""

from __future__ import annotations

import numpy as np

from src.inference.matching.base_scorer import BaseScorer, ScoreResult


def temporal_score(
    frame_scores: list[float],
    kappa_low: float = 0.45,
    v0: float = 0.05,
) -> float:
    """Compute S_temporal = rho_hit * (1 - min(1, Var(s) / v0))."""
    if not frame_scores:
        return 0.0
    arr = np.asarray(frame_scores, dtype=np.float64)
    rho_hit = float(np.mean(arr >= kappa_low))
    var = float(np.var(arr))
    stability = 1.0 - min(1.0, var / max(1e-9, v0))
    return float(max(0.0, min(1.0, rho_hit * stability)))


class TemporalScorer(BaseScorer):
    """Scores temporal consistency of a track's per-frame similarity scores."""

    name = "temporal_scorer"

    def __init__(self, *, kappa_low: float = 0.45, v0: float = 0.05) -> None:
        self._kappa_low = kappa_low
        self._v0 = v0

    def score(self, frame_scores: list[float]) -> ScoreResult:
        if not frame_scores:
            return ScoreResult(
                score=0.0,
                explanation={"frameCount": 0, "rhoHit": 0.0, "variance": 0.0},
            )
        arr = np.asarray(frame_scores, dtype=np.float64)
        rho_hit = float(np.mean(arr >= self._kappa_low))
        var = float(np.var(arr))
        s = temporal_score(frame_scores, kappa_low=self._kappa_low, v0=self._v0)
        return ScoreResult(
            score=s,
            explanation={
                "frameCount": len(frame_scores),
                "rhoHit": round(rho_hit, 4),
                "variance": round(var, 6),
                "kappaLow": self._kappa_low,
                "v0": self._v0,
            },
        )
