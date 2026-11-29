"""BaseScorer ABC and unified ScoreResult contract for Phase 37-38 scorers."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from pydantic import BaseModel, Field


class ScoreResult(BaseModel):
    score: float
    normalised: float | None = None
    warming_up: bool = False
    explanation: dict[str, Any] = Field(default_factory=dict)


class BaseScorer(ABC):
    """Base contract for matching, temporal, and plausibility scorers."""

    name: str

    @abstractmethod
    def score(self, *args: Any, **kwargs: Any) -> ScoreResult:
        """Compute a ScoreResult with an explanation payload."""
