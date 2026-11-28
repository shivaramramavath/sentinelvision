"""Abstract model evaluator contract. Pattern: Strategy."""

from abc import ABC, abstractmethod
from typing import Any


class BaseEvaluator(ABC):
    """Base contract for computing offline evaluation and gate metrics."""

    @abstractmethod
    def evaluate(self, predictions: Any, targets: Any) -> dict[str, float]:
        """Compute evaluation metrics dictionary."""
