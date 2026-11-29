"""Logistic regression fusion model with balanced class weights."""

from __future__ import annotations

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler

from src.models.classical.fusion.fusion_model import FusionModel


class LogisticFusion(FusionModel):
    model_type = "logistic"

    def __init__(self, *, seed: int = 42, c: float = 1.0) -> None:
        self._seed = seed
        self._scaler = StandardScaler()
        self._clf = LogisticRegression(
            C=c,
            class_weight="balanced",
            random_state=seed,
            max_iter=1000,
        )

    def fit(self, x: np.ndarray, y: np.ndarray) -> LogisticFusion:
        xs = self._scaler.fit_transform(x)
        self._clf.fit(xs, y)
        return self

    def predict_proba(self, x: np.ndarray) -> np.ndarray:
        xs = self._scaler.transform(x)
        return self._clf.predict_proba(xs)[:, 1].astype(np.float64)
