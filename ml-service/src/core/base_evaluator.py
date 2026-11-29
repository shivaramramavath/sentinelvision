"""Abstract BaseEvaluator contract for model evaluation."""

from __future__ import annotations

from abc import ABC, abstractmethod

import torch.nn as nn


class BaseEvaluator(ABC):
    """Base contract for validation/test evaluators."""

    @abstractmethod
    def evaluate(self, model: nn.Module, split: str) -> dict[str, float]:
        """Evaluate `model` on `split` and return scalar metrics."""
