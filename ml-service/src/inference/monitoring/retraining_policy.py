"""Retraining trigger and auto-verification override-rate safety policy."""

from __future__ import annotations

from pydantic import BaseModel


class RetrainingDecision(BaseModel):
    should_create_task: bool
    reason: str | None = None
    status: str = "pending_admin_approval"
    auto_retrain: bool = False


class OverrideSafetySignal(BaseModel):
    override_rate: float
    total_auto_verified: int
    overridden: int
    should_pause_auto_verify: bool


class RetrainingTriggerPolicy:
    """Creates a pending admin-approval task on sustained drift or label volume."""

    def __init__(
        self,
        *,
        sustained_drift_days: int = 3,
        min_new_labels: int = 250,
        override_pause_threshold: float = 0.05,
        min_auto_verified_for_pause: int = 20,
    ) -> None:
        self._sustained_drift_days = sustained_drift_days
        self._min_new_labels = min_new_labels
        self._override_pause_threshold = override_pause_threshold
        self._min_auto_verified_for_pause = min_auto_verified_for_pause

    def evaluate_retraining(
        self, *, consecutive_drift_days: int, new_labels_count: int
    ) -> RetrainingDecision:
        if consecutive_drift_days >= self._sustained_drift_days:
            return RetrainingDecision(
                should_create_task=True,
                reason=f"Sustained drift for {consecutive_drift_days} days",
            )
        if new_labels_count >= self._min_new_labels:
            return RetrainingDecision(
                should_create_task=True,
                reason=f"{new_labels_count} new human-checked labels available",
            )
        return RetrainingDecision(should_create_task=False)

    def evaluate_override_rate(
        self, *, auto_verified_total: int, auto_verified_overrides: int
    ) -> OverrideSafetySignal:
        if auto_verified_total <= 0:
            return OverrideSafetySignal(
                override_rate=0.0,
                total_auto_verified=0,
                overridden=0,
                should_pause_auto_verify=False,
            )
        rate = round(auto_verified_overrides / auto_verified_total, 6)
        should_pause = (
            auto_verified_total >= self._min_auto_verified_for_pause
            and rate > self._override_pause_threshold
        )
        return OverrideSafetySignal(
            override_rate=rate,
            total_auto_verified=auto_verified_total,
            overridden=auto_verified_overrides,
            should_pause_auto_verify=should_pause,
        )
