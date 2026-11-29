"""GateChain runs every predicate and collects all failed reasons."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import numpy as np
from pydantic import BaseModel

from src.inference.pipeline.gate.predicate import GatePredicate


class GateResult(BaseModel):
    passed: bool
    reasons: list[str]
    values: dict[str, float]
    quality: float


class GateChain:
    """Runs all registered GatePredicates without short-circuiting."""

    def __init__(
        self,
        predicates: list[GatePredicate],
        scorer: Callable[[dict[str, float]], float] | None = None,
    ) -> None:
        self._predicates = predicates
        self._scorer = scorer

    @property
    def predicates(self) -> list[GatePredicate]:
        return list(self._predicates)

    def evaluate(self, crop: np.ndarray, meta: dict[str, Any] | None = None) -> GateResult:
        context = meta or {}
        reasons: list[str] = []
        values: dict[str, float] = {}

        for pred in self._predicates:
            passed, val = pred.check(crop, context)
            if val is not None:
                values[pred.name] = float(val)
            if not passed:
                reasons.append(pred.name)

        quality = float(self._scorer(values)) if self._scorer else (1.0 if not reasons else 0.0)
        return GateResult(
            passed=len(reasons) == 0,
            reasons=reasons,
            values=values,
            quality=max(0.0, min(1.0, quality)),
        )
