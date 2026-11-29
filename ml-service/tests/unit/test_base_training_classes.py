"""Unit tests for BaseModelTrainer, BaseEvaluator, BasePreprocessor, and BasePipeline."""

from __future__ import annotations

from pathlib import Path

import torch.nn as nn

from src.core.base_evaluator import BaseEvaluator
from src.core.base_pipeline import BasePipeline
from src.core.base_preprocessor import BasePreprocessor
from src.core.base_trainer import BaseModelTrainer, TrainConfig
from src.infrastructure.tracking.tracker import NullExperimentTracker


class _DummyTrainer(BaseModelTrainer):
    def build_model(self) -> nn.Module:
        return nn.Linear(4, 2)

    def train_epoch(self, epoch: int) -> dict[str, float]:
        return {"train_loss": 1.0 / epoch}

    def validate(self, epoch: int) -> dict[str, float]:
        return {"val_mAP": 0.5 + 0.1 * epoch}


class _DummyEvaluator(BaseEvaluator):
    def evaluate(self, model: nn.Module, split: str) -> dict[str, float]:
        del model, split
        return {"Rank-1": 0.8, "mAP": 0.7}


class _DummyPreprocessor(BasePreprocessor):
    def preprocess(self, sample: int) -> int:
        return sample * 2


class _DummyPipeline(BasePipeline):
    def run(self) -> dict[str, float]:
        return {"ok": 1.0}


def test_base_trainer_fit_template_logs_and_checkpoints(tmp_path: Path) -> None:
    tracker = NullExperimentTracker()
    tracker.start_run(
        "reid/osnet/dummy/20261129-1",
        {
            "task": "reid",
            "model": "osnet",
            "dataset": "dummy",
            "dataset_manifest_sha256": "abc123",
            "git_sha": "deadbeef",
            "seed": "42",
            "hardware": "cpu",
        },
    )
    cfg = TrainConfig(epochs=2, seed=42, checkpoint_dir=tmp_path / "ckpts")
    trainer = _DummyTrainer(tracker, cfg)
    res = trainer.fit()
    tracker.end_run("FINISHED")

    assert res.best_epoch == 2
    assert res.best_metric == 0.7
    assert res.best_checkpoint is not None and res.best_checkpoint.exists()
    assert len(tracker.runs[0]["metrics"]) == 2
    assert _DummyEvaluator().evaluate(nn.Linear(4, 2), "val")["mAP"] == 0.7
    assert _DummyPreprocessor().preprocess(3) == 6
    assert _DummyPipeline().run()["ok"] == 1.0
