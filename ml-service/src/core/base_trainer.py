"""Base training classes: TrainConfig, TrainResult, and BaseModelTrainer Template Method."""

from __future__ import annotations

import logging
import random
from abc import ABC, abstractmethod
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn
from pydantic import BaseModel, Field

from src.infrastructure.tracking.tracker import IExperimentTracker

logger = logging.getLogger(__name__)


class TrainConfig(BaseModel):
    backbone: str = "osnet_x1_0"
    epochs: int = 60
    lr: float = 3.5e-4
    batch_p: int = 16
    batch_k: int = 4
    label_smoothing: float = 0.1
    margin: float = 0.3
    seed: int = 42
    checkpoint_dir: Path = Path("artifacts/checkpoints")
    metric_key: str = "val_mAP"


class TrainResult(BaseModel):
    best_epoch: int
    best_metric: float
    best_checkpoint: Path | None = None
    history: list[dict[str, float]] = Field(default_factory=list)


class BaseModelTrainer(ABC):
    """Template Method base trainer: seed -> setup -> epoch loop -> checkpoint -> finalize."""

    def __init__(self, tracker: IExperimentTracker, config: TrainConfig) -> None:
        self._tracker = tracker
        self._config = config
        self._model: nn.Module | None = None

    @property
    def config(self) -> TrainConfig:
        return self._config

    def set_seed(self) -> None:
        seed = self._config.seed
        random.seed(seed)
        np.random.seed(seed)
        torch.manual_seed(seed)
        if torch.cuda.is_available():
            torch.cuda.manual_seed_all(seed)
        if hasattr(torch.backends, "cudnn"):
            torch.backends.cudnn.deterministic = True
            torch.backends.cudnn.benchmark = False

    def setup(self) -> None:
        self._config.checkpoint_dir.mkdir(parents=True, exist_ok=True)
        self._model = self.build_model()
        self._tracker.log_params(self._config.model_dump(mode="json"))

    def save_checkpoint(self, epoch: int, *, is_best: bool = False) -> Path:
        assert self._model is not None
        name = "best.pt" if is_best else f"epoch_{epoch}.pt"
        out = self._config.checkpoint_dir / name
        torch.save({"epoch": epoch, "state_dict": self._model.state_dict()}, out)
        return out

    def finalize(self, result: TrainResult) -> None:
        if result.best_checkpoint is not None and result.best_checkpoint.exists():
            self._tracker.log_artifact(result.best_checkpoint)
        logger.info(
            "Training finished: best_epoch=%d best_%s=%.4f",
            result.best_epoch,
            self._config.metric_key,
            result.best_metric,
        )

    def fit(self) -> TrainResult:
        self.set_seed()
        self.setup()
        best_metric = float("-inf")
        best_epoch = 0
        best_ckpt: Path | None = None
        history: list[dict[str, float]] = []

        for epoch in range(1, self._config.epochs + 1):
            train_metrics = self.train_epoch(epoch)
            val_metrics = self.validate(epoch)
            merged = {**train_metrics, **val_metrics}
            self._tracker.log_metrics(merged, step=epoch)
            history.append(merged)

            score = float(merged.get(self._config.metric_key, 0.0))
            if score >= best_metric:
                best_metric = score
                best_epoch = epoch
                best_ckpt = self.save_checkpoint(epoch, is_best=True)

        result = TrainResult(
            best_epoch=best_epoch,
            best_metric=best_metric if best_epoch > 0 else 0.0,
            best_checkpoint=best_ckpt,
            history=history,
        )
        self.finalize(result)
        return result

    @abstractmethod
    def build_model(self) -> nn.Module: ...

    @abstractmethod
    def train_epoch(self, epoch: int) -> dict[str, float]: ...

    @abstractmethod
    def validate(self, epoch: int) -> dict[str, float]: ...
