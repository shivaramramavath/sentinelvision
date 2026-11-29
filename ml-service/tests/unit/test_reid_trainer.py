"""Unit tests for OsnetReidModel and ReidTrainer."""

from __future__ import annotations

from pathlib import Path

import torch
import torch.nn as nn

from src.core.base_evaluator import BaseEvaluator
from src.core.base_trainer import TrainConfig
from src.infrastructure.tracking.tracker import NullExperimentTracker
from src.training.reid.trainer import ReidTrainer


class _StubEval(BaseEvaluator):
    def evaluate(self, model: nn.Module, split: str) -> dict[str, float]:
        del model, split
        return {"Rank-1": 0.75, "mAP": 0.68}


def test_reid_trainer_runs_deterministic_epochs_and_logs_metrics(tmp_path: Path) -> None:
    def batch_provider(_epoch: int) -> list[tuple[torch.Tensor, torch.Tensor]]:
        imgs = torch.randn(8, 3, 64, 32)
        labels = torch.tensor([0, 0, 1, 1, 2, 2, 3, 3], dtype=torch.long)
        return [(imgs, labels)]

    tracker = NullExperimentTracker()
    tracker.start_run(
        "reid/osnet/synth/20261129-1",
        {
            "task": "reid",
            "model": "osnet",
            "dataset": "synth",
            "dataset_manifest_sha256": "abc123",
            "git_sha": "deadbeef",
            "seed": "42",
            "hardware": "cpu",
        },
    )
    cfg = TrainConfig(
        epochs=2,
        lr=3.5e-4,
        batch_p=4,
        batch_k=2,
        seed=42,
        checkpoint_dir=tmp_path / "ckpts",
    )
    trainer = ReidTrainer(
        tracker,
        cfg,
        num_classes=4,
        batch_provider=batch_provider,
        evaluator=_StubEval(),
    )
    res = trainer.fit()
    tracker.end_run("FINISHED")

    assert res.best_epoch in (1, 2)
    assert res.best_checkpoint is not None and res.best_checkpoint.exists()
    assert "train_loss" in res.history[0]
    assert "lr" in res.history[0]
    assert "val_mAP" in res.history[0]
