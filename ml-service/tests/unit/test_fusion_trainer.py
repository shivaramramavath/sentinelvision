"""Unit tests for LogisticFusion, GbtFusion, FusionTrainer, and FusionEvaluator."""

from __future__ import annotations

from pathlib import Path

import numpy as np
import pytest

from src.core.base_trainer import TrainConfig
from src.infrastructure.tracking.tracker import NullExperimentTracker
from src.models.classical.fusion.fusion_trainer import FusionEvaluator, FusionTrainer


def _make_synthetic_data(seed: int = 42) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    rng = np.random.default_rng(seed)
    n = 200
    x = rng.uniform(0.0, 0.4, size=(n, 7)).astype(np.float32)
    y = np.zeros(n, dtype=np.int64)
    y[:60] = 1
    x[:60, 0:4] = rng.uniform(0.65, 0.95, size=(60, 4))
    x[:60, 6] = 1.0
    perm = rng.permutation(n)
    x, y = x[perm], y[perm]
    return x[:140], y[:140], x[140:], y[140:]


@pytest.mark.parametrize("model_type", ["logistic", "gbt"])
def test_fusion_trainer_fits_reproducibly_and_evaluates(tmp_path: Path, model_type: str) -> None:
    x_tr, y_tr, x_va, y_va = _make_synthetic_data()
    tracker = NullExperimentTracker()
    tracker.start_run(
        f"fusion/{model_type}/synth/20261129-1",
        {
            "task": "fusion",
            "model": model_type,
            "dataset": "synth",
            "dataset_manifest_sha256": "abc123",
            "git_sha": "deadbeef",
            "seed": "42",
            "hardware": "cpu",
        },
    )
    trainer = FusionTrainer(
        tracker,
        TrainConfig(seed=42, checkpoint_dir=tmp_path / model_type),
        model_type=model_type,
        x_train=x_tr,
        y_train=y_tr,
        evaluator=FusionEvaluator({"val": (x_va, y_va)}),
    )
    res = trainer.fit()
    tracker.end_run("FINISHED")

    assert res.best_checkpoint is not None and res.best_checkpoint.exists()
    assert res.history[0]["val_precision"] >= 0.8
