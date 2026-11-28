"""Abstract model predictor contract. Pattern: Facade / Strategy."""

from abc import ABC, abstractmethod
from typing import Any


class BaseModelPredictor(ABC):
    """Base contract for serving predictions from a loaded model."""

    @abstractmethod
    def predict(self, payload: Any) -> Any:
        """Execute prediction for a request payload."""
