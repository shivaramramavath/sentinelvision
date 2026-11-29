"""Platt logistic calibrator (used when calibration N <= 1000)."""

from __future__ import annotations

import numpy as np
from sklearn.linear_model import LogisticRegression

from src.models.classical.fusion.calibrator import Calibrator


class PlattCalibrator(Calibrator):
    method = "platt"

    def __init__(self) -> None:
        self._lr = LogisticRegression(random_state=42)

    @staticmethod
    def _to_logits(probs: np.ndarray) -> np.ndarray:
        p = np.clip(np.asarray(probs, dtype=np.float64), 1e-6, 1.0 - 1e-6)
        return np.log(p / (1.0 - p)).reshape(-1, 1)

    def fit(self, probs: np.ndarray, y: np.ndarray) -> PlattCalibrator:
        self._lr.fit(self._to_logits(probs), np.asarray(y, dtype=np.int64))
        return self

    def transform(self, probs: np.ndarray) -> np.ndarray:
        return self._lr.predict_proba(self._to_logits(probs))[:, 1].astype(np.float64)
