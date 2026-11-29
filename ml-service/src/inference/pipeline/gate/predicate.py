"""Abstract gate predicate contract (Chain of Responsibility)."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

import numpy as np


class GatePredicate(ABC):
    """Single quality-gate check returning (passed, measured_value)."""

    name: str

    @abstractmethod
    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        """Evaluate crop and metadata; return (passed, optional numeric value)."""
