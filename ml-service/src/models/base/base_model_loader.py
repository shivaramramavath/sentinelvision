"""Abstract model artifact loader contract. Pattern: Factory / Loader."""

from abc import ABC, abstractmethod
from pathlib import Path

from src.models.base.base_model import BaseMLModel


class BaseModelLoader(ABC):
    """Base contract for loading verified model artifacts from disk/registry."""

    @abstractmethod
    def load_artifact(self, artifact_path: Path) -> BaseMLModel:
        """Verify and instantiate a BaseMLModel from an artifact path."""
