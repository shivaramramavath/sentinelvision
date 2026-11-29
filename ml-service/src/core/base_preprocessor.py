"""Abstract BasePreprocessor contract for training/inference sample transforms."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class BasePreprocessor(ABC):
    """Base contract for image/feature preprocessors."""

    @abstractmethod
    def preprocess(self, sample: Any) -> Any:
        """Transform a single input sample."""
