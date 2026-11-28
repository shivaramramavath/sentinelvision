"""Abstract model contract. Pattern: Strategy / Adapter."""

from abc import ABC, abstractmethod
from typing import Any


class BaseMLModel(ABC):
    """Base contract for all ML models; concrete subclasses implement all methods."""

    @abstractmethod
    def load(self) -> None:
        """Load model weights and initialize runtime state."""

    @abstractmethod
    def predict(self, inputs: Any) -> Any:
        """Run inference on preprocessed inputs."""

    @abstractmethod
    def evaluate(self, dataset: Any) -> dict[str, float]:
        """Evaluate model metrics on a validation/test dataset."""

    @abstractmethod
    def get_model_metadata(self) -> dict[str, Any]:
        """Return model name, version, device, and loaded status."""
