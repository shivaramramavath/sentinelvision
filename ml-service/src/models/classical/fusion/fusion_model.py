"""Abstract FusionModel Strategy contract."""

from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path

import joblib
import numpy as np


class FusionModel(ABC):
    """Strategy base class for classical fusion models (Logistic, GBT)."""

    model_type: str

    @abstractmethod
    def fit(self, x: np.ndarray, y: np.ndarray) -> FusionModel:
        """Fit the fusion model on feature matrix x (N, 7) and binary labels y."""

    @abstractmethod
    def predict_proba(self, x: np.ndarray) -> np.ndarray:
        """Return positive-class probabilities of shape (N,)."""

    def save(self, path: Path) -> Path:
        path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self, path)
        return path

    @classmethod
    def load(cls, path: Path) -> FusionModel:
        model = joblib.load(path)
        if not isinstance(model, FusionModel):
            raise TypeError(f"Loaded object at {path} is not a FusionModel")
        return model
