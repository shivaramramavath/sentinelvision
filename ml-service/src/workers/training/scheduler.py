"""Weekly training scheduler & trigger policy for fusion and Re-ID."""

from __future__ import annotations

from typing import Literal, Protocol

from pydantic import BaseModel


class TrainingTrigger(BaseModel):
    kind: Literal["schedule", "drift", "manual"]
    model: Literal["fusion", "reid"]


class TrainingDecision(BaseModel):
    action: Literal["run", "skip"]
    model: Literal["fusion", "reid"]
    reason: str


class ITrainingTrigger(Protocol):
    def decide(
        self,
        *,
        model: Literal["fusion", "reid"],
        new_gold_labels: int,
        distinct_cases: int,
        days_since_training: int,
        drift_alert: bool,
    ) -> TrainingDecision: ...


class TrainingScheduler:
    """Decides whether to run fusion/Re-ID retraining or skip with a reason."""

    def __init__(
        self,
        *,
        min_fusion_labels: int = 50,
        min_reid_labels: int = 200,
        min_reid_cases: int = 10,
        min_interval_days: int = 7,
    ) -> None:
        self._min_fusion_labels = min_fusion_labels
        self._min_reid_labels = min_reid_labels
        self._min_reid_cases = min_reid_cases
        self._min_interval_days = min_interval_days

    def decide(
        self,
        *,
        model: Literal["fusion", "reid"],
        new_gold_labels: int,
        distinct_cases: int,
        days_since_training: int,
        drift_alert: bool,
    ) -> TrainingDecision:
        if not drift_alert and days_since_training < self._min_interval_days:
            return TrainingDecision(
                action="skip",
                model=model,
                reason=(
                    f"Skipped: last run was {days_since_training}d ago "
                    f"(< {self._min_interval_days}d)"
                ),
            )

        if model == "fusion":
            if new_gold_labels < self._min_fusion_labels:
                return TrainingDecision(
                    action="skip",
                    model="fusion",
                    reason=(
                        f"Skipped: not enough labels "
                        f"({new_gold_labels} < {self._min_fusion_labels})"
                    ),
                )
            return TrainingDecision(
                action="run",
                model="fusion",
                reason="Drift alert active" if drift_alert else "Weekly schedule & label count met",
            )

        if new_gold_labels < self._min_reid_labels or distinct_cases < self._min_reid_cases:
            return TrainingDecision(
                action="skip",
                model="reid",
                reason=(
                    f"Skipped: not enough labels/cases "
                    f"({new_gold_labels}/{self._min_reid_labels} labels, "
                    f"{distinct_cases}/{self._min_reid_cases} cases)"
                ),
            )
        return TrainingDecision(
            action="run",
            model="reid",
            reason=(
                "Drift alert active"
                if drift_alert
                else "Weekly schedule & Re-ID thresholds met"
            ),
        )
