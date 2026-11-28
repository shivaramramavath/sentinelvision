"""Abstract model trainer contract. Pattern: Template Method."""

from abc import ABC, abstractmethod
from typing import Any


class BaseModelTrainer(ABC):
    """Base contract for offline model training jobs."""

    @abstractmethod
    def train(self, dataset: Any, params: dict[str, Any]) -> Any:
        """Train a model artifact and return training metrics."""
