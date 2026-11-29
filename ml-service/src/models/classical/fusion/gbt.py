"""Gradient Boosted Trees fusion model with fixed seed and class weights."""

from __future__ import annotations

import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.utils.class_weight import compute_sample_weight

from src.models.classical.fusion.fusion_model import FusionModel


class GbtFusion(FusionModel):
    model_type = "gbt"

    def __init__(
        self,
        *,
        seed: int = 42,
        n_estimators: int = 100,
        learning_rate: float = 0.05,
        max_depth: int = 3,
    ) -> None:
        self._seed = seed
        self._clf = GradientBoostingClassifier(
            n_estimators=n_estimators,
            learning_rate=learning_rate,
            max_depth=max_depth,
            random_state=seed,
        )

    def fit(self, x: np.ndarray, y: np.ndarray) -> GbtFusion:
        weights = compute_sample_weight(class_weight="balanced", y=y)
        self._clf.fit(x, y, sample_weight=weights)
        return self

    def predict_proba(self, x: np.ndarray) -> np.ndarray:
        return self._clf.predict_proba(x)[:, 1].astype(np.float64)
