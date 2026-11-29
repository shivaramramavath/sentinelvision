"""Per-stage latency budgets and profiling summary aligned with Prometheus histograms."""

from __future__ import annotations

import time
from collections import defaultdict
from collections.abc import Iterator
from contextlib import contextmanager

import numpy as np
from pydantic import BaseModel, Field

from src.core.metrics import PIPELINE_STAGE_DURATION


class StageBudget(BaseModel):
    stage: str = Field(min_length=1)
    p50_ms: float = Field(gt=0)
    p95_ms: float = Field(gt=0)


DEFAULT_STAGE_BUDGETS: dict[str, StageBudget] = {
    "frame_load": StageBudget(stage="frame_load", p50_ms=15.0, p95_ms=40.0),
    "person_detect": StageBudget(stage="person_detect", p50_ms=35.0, p95_ms=90.0),
    "track": StageBudget(stage="track", p50_ms=5.0, p95_ms=15.0),
    "gate": StageBudget(stage="gate", p50_ms=10.0, p95_ms=30.0),
    "embed": StageBudget(stage="embed", p50_ms=25.0, p95_ms=80.0),
    "match": StageBudget(stage="match", p50_ms=40.0, p95_ms=120.0),
    "fuse": StageBudget(stage="fuse", p50_ms=5.0, p95_ms=15.0),
    "emit": StageBudget(stage="emit", p50_ms=15.0, p95_ms=50.0),
}

CAPTURE_TO_ALERT_P95_BUDGET_MS = 5000.0


class StageProfiler:
    """Collects per-stage latencies, exports to Prometheus, and validates stage budgets."""

    def __init__(self, budgets: dict[str, StageBudget] | None = None) -> None:
        self._budgets = dict(budgets or DEFAULT_STAGE_BUDGETS)
        self._samples_ms: dict[str, list[float]] = defaultdict(list)

    @property
    def budgets(self) -> dict[str, StageBudget]:
        return self._budgets

    def record(self, stage: str, duration_ms: float) -> None:
        self._samples_ms[stage].append(duration_ms)
        PIPELINE_STAGE_DURATION.labels(stage=stage).observe(max(0.0, duration_ms) / 1000.0)

    @contextmanager
    def observe(self, stage: str) -> Iterator[None]:
        start = time.perf_counter()
        try:
            yield
        finally:
            self.record(stage, (time.perf_counter() - start) * 1000.0)

    def summarize(self) -> dict[str, StageBudget]:
        summary: dict[str, StageBudget] = {}
        for stage, vals in self._samples_ms.items():
            if not vals:
                continue
            arr = np.asarray(vals, dtype=np.float64)
            summary[stage] = StageBudget(
                stage=stage,
                p50_ms=round(float(np.percentile(arr, 50)), 3),
                p95_ms=round(float(np.percentile(arr, 95)), 3),
            )
        return summary

    def total_p95_budget_ms(self) -> float:
        return sum(b.p95_ms for b in self._budgets.values())

    def check_budgets(self) -> list[str]:
        violations: list[str] = []
        summary = self.summarize()
        for stage, measured in summary.items():
            budget = self._budgets.get(stage)
            if budget is not None and measured.p95_ms > budget.p95_ms:
                violations.append(
                    f"{stage}: p95 {measured.p95_ms:.2f} ms > budget {budget.p95_ms:.2f} ms"
                )
        return violations
