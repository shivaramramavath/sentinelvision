"""Abstract preprocessor contract. Pattern: Strategy."""

from abc import ABC, abstractmethod
from typing import Any


class BasePreprocessor(ABC):
    """Base contract for deterministic input preprocessing."""

    @abstractmethod
    def transform(self, raw: Any) -> Any:
        """Transform raw input into model-ready format."""
