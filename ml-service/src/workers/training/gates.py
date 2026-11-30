"""Evaluation gates comparing candidate vs active model before pending registration."""

from __future__ import annotations

from typing import Protocol

from pydantic import BaseModel


class EvalMetrics(BaseModel):
    frozen_test_score: float
    recent_holdout_score: float
    ece: float
    per_camera_scores: dict[str, float] = {}


class GateReport(BaseModel):
    frozen_test_ok: bool
    holdout_improved: bool
    ece_ok: bool
    per_camera_ok: bool
    passed: bool
    details: dict[str, object]


class IGate(Protocol):
    def check(self, candidate: EvalMetrics, active: EvalMetrics) -> GateReport: ...


class GateRunner:
    """Enforces frozen-test non-regression, holdout gain, ECE, and per-camera checks."""

    def __init__(self, *, max_ece: float = 0.05, tolerance: float = 0.005) -> None:
        self._max_ece = max_ece
        self._tolerance = tolerance

    def check(self, candidate: EvalMetrics, active: EvalMetrics) -> GateReport:
        frozen_ok = candidate.frozen_test_score >= (active.frozen_test_score - self._tolerance)
        holdout_improved = candidate.recent_holdout_score > active.recent_holdout_score
        ece_ok = candidate.ece <= self._max_ece

        regressed_cameras = [
            cam
            for cam, act_score in active.per_camera_scores.items()
            if candidate.per_camera_scores.get(cam, act_score) < (act_score - self._tolerance)
        ]
        per_camera_ok = len(regressed_cameras) == 0
        passed = frozen_ok and holdout_improved and ece_ok and per_camera_ok

        return GateReport(
            frozen_test_ok=frozen_ok,
            holdout_improved=holdout_improved,
            ece_ok=ece_ok,
            per_camera_ok=per_camera_ok,
            passed=passed,
            details={
                "candidate_frozen": candidate.frozen_test_score,
                "active_frozen": active.frozen_test_score,
                "candidate_holdout": candidate.recent_holdout_score,
                "active_holdout": active.recent_holdout_score,
                "candidate_ece": candidate.ece,
                "regressed_cameras": regressed_cameras,
            },
        )
