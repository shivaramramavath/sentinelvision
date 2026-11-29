"""Abstract BasePipeline contract for training workflows."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class BasePipeline(ABC):
    """Base contract for end-to-end training & evaluation pipelines."""

    @abstractmethod
    def run(self, *args: Any, **kwargs: Any) -> dict[str, Any]:
        """Execute the pipeline and return structured summary results."""
