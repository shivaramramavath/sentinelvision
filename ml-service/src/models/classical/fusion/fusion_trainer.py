"""FusionTrainer (BaseModelTrainer) and FusionEvaluator (BaseEvaluator)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import torch.nn as nn
from sklearn.metrics import precision_score, recall_score

from src.core.base_evaluator import BaseEvaluator
from src.core.base_trainer import BaseModelTrainer, TrainConfig, TrainResult
from src.infrastructure.tracking.tracker import IExperimentTracker
from src.models.classical.fusion.fusion_model import FusionModel
from src.models.classical.fusion.gbt import GbtFusion
from src.models.classical.fusion.logistic import LogisticFusion


def _recall_at_fmr(probs: np.ndarray, y: np.ndarray, target_fmr: float) -> float:
    neg = probs[y == 0]
    pos = probs[y == 1]
    if len(neg) == 0 or len(pos) == 0:
        return 0.0
    thresh = float(np.quantile(neg, 1.0 - target_fmr))
    return float(np.mean(pos >= thresh))


class FusionEvaluator(BaseEvaluator):
    """Evaluates a FusionModel on a split for precision, recall, and FMR@1%/0.1%."""

    def __init__(self, splits: dict[str, tuple[np.ndarray, np.ndarray]]) -> None:
        self._splits = splits

    def evaluate(self, model: Any, split: str) -> dict[str, float]:
        x, y = self._splits[split]
        probs = model.predict_proba(x)
        preds = (probs >= 0.5).astype(np.int64)
        return {
            "precision": float(precision_score(y, preds, zero_division=0)),
            "recall": float(recall_score(y, preds, zero_division=0)),
            "recall_at_1pct_fmr": _recall_at_fmr(probs, y, 0.01),
            "recall_at_0_1pct_fmr": _recall_at_fmr(probs, y, 0.001),
        }


class FusionTrainer(BaseModelTrainer):
    """Trains LogisticFusion or GbtFusion reproducibly from fixed seeds."""

    def __init__(
        self,
        tracker: IExperimentTracker,
        config: TrainConfig,
        *,
        model_type: str,
        x_train: np.ndarray,
        y_train: np.ndarray,
        evaluator: FusionEvaluator,
    ) -> None:
        super().__init__(tracker, config)
        self._model_type = model_type
        self._x_train = x_train
        self._y_train = y_train
        self._evaluator = evaluator
        self._fusion_model: FusionModel | None = None

    @property
    def fusion_model(self) -> FusionModel | None:
        return self._fusion_model

    def build_model(self) -> nn.Module:
        if self._model_type == "logistic":
            self._fusion_model = LogisticFusion(seed=self._config.seed)
        elif self._model_type == "gbt":
            self._fusion_model = GbtFusion(seed=self._config.seed)
        else:
            raise ValueError(f"Unsupported fusion model_type: {self._model_type}")
        return nn.Identity()

    def save_checkpoint(self, epoch: int, *, is_best: bool = False) -> Path:
        del epoch
        assert self._fusion_model is not None
        name = "best_fusion.joblib" if is_best else "fusion.joblib"
        out = self._config.checkpoint_dir / name
        return self._fusion_model.save(out)

    def train_epoch(self, epoch: int) -> dict[str, float]:
        del epoch
        assert self._fusion_model is not None
        self._fusion_model.fit(self._x_train, self._y_train)
        return {"fitted": 1.0}

    def validate(self, epoch: int) -> dict[str, float]:
        del epoch
        assert self._fusion_model is not None
        metrics = self._evaluator.evaluate(self._fusion_model, "val")
        return {f"val_{k}": v for k, v in metrics.items()}

    def fit(self) -> TrainResult:
        # Classical fusion fits in a single deterministic pass.
        self._config = self._config.model_copy(update={"epochs": 1, "metric_key": "val_precision"})
        return super().fit()
