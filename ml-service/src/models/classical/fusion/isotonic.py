"""Isotonic regression calibrator (used when calibration N > 1000)."""

from __future__ import annotations

import numpy as np
from sklearn.isotonic import IsotonicRegression

from src.models.classical.fusion.calibrator import Calibrator


class IsotonicCalibrator(Calibrator):
    method = "isotonic"

    def __init__(self) -> None:
        self._iso = IsotonicRegression(y_min=0.0, y_max=1.0, out_of_bounds="clip")

    def fit(self, probs: np.ndarray, y: np.ndarray) -> IsotonicCalibrator:
        self._iso.fit(np.asarray(probs, dtype=np.float64), np.asarray(y, dtype=np.int64))
        return self

    def transform(self, probs: np.ndarray) -> np.ndarray:
        return np.clip(self._iso.predict(np.asarray(probs, dtype=np.float64)), 0.0, 1.0)
