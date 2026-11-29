"""Unit tests for cross-domain TrainingPipeline and ModelEvaluationFailed gate."""

from __future__ import annotations

from pathlib import Path

import pytest
import torch.nn as nn

from src.core.base_evaluator import BaseEvaluator
from src.core.base_trainer import BaseModelTrainer, TrainConfig
from src.infrastructure.tracking.tracker import NullExperimentTracker
from src.training.reid.training_pipeline import ModelEvaluationFailed, TrainingPipeline


class _StubTrainer(BaseModelTrainer):
    def __init__(self, tracker: NullExperimentTracker, cfg: TrainConfig, score: float) -> None:
        super().__init__(tracker, cfg)
        self._score = score

    def build_model(self) -> nn.Module:
        return nn.Linear(4, 2)

    def train_epoch(self, epoch: int) -> dict[str, float]:
        return {"train_loss": 0.5 / epoch}

    def validate(self, epoch: int) -> dict[str, float]:
        del epoch
        return {"val_mAP": self._score}


class _StubEvaluator(BaseEvaluator):
    def __init__(self, scores_by_tag: dict[str, dict[str, float]]) -> None:
        self._scores = scores_by_tag

    def evaluate(self, model: nn.Module, split: str) -> dict[str, float]:
        del split
        tag = getattr(model, "tag", "public")
        return self._scores[tag]


def _make_tracker() -> NullExperimentTracker:
    t = NullExperimentTracker()
    t.start_run(
        "reid/osnet/cross/20261129-1",
        {
            "task": "reid",
            "model": "osnet",
            "dataset": "cross",
            "dataset_manifest_sha256": "abc",
            "git_sha": "deadbeef",
            "seed": "42",
            "hardware": "cpu",
        },
    )
    return t


def test_cross_domain_protocol_logs_gap_and_picks_better_finetune(tmp_path: Path) -> None:
    tracker = _make_tracker()
    pub_dir = tmp_path / "pub"
    ft_dir = tmp_path / "ft"
    pub_trainer = _StubTrainer(tracker, TrainConfig(epochs=1, checkpoint_dir=pub_dir), 0.80)

    def loader(ckpt: Path) -> nn.Module:
        m = nn.Linear(4, 2)
        m.tag = "ft" if "ft" in str(ckpt) else "public"  # type: ignore[attr-defined]
        return m

    pub_eval = _StubEvaluator({"public": {"mAP": 0.82, "Rank-1": 0.90}})
    own_eval = _StubEvaluator(
        {
            "public": {"mAP": 0.55, "Rank-1": 0.65},
            "ft": {"mAP": 0.68, "Rank-1": 0.76},
        }
    )

    pipeline = TrainingPipeline(
        tracker=tracker,
        public_trainer=pub_trainer,
        public_evaluator=pub_eval,
        own_evaluator=own_eval,
        model_loader=loader,
        finetune_trainer_factory=lambda _ckpt: _StubTrainer(
            tracker, TrainConfig(epochs=1, lr=1e-5, checkpoint_dir=ft_dir), 0.68
        ),
        min_own_map=0.50,
    )
    summary = pipeline.run()
    assert summary["finetuned"] is True
    assert summary["domainGap"]["mAP"] == pytest.approx(0.27, abs=1e-6)
    assert summary["ownVal"]["mAP"] == 0.68


def test_cross_domain_protocol_raises_on_failed_gate(tmp_path: Path) -> None:
    tracker = _make_tracker()
    pub_trainer = _StubTrainer(
        tracker, TrainConfig(epochs=1, checkpoint_dir=tmp_path / "pub"), 0.80
    )
    pipeline = TrainingPipeline(
        tracker=tracker,
        public_trainer=pub_trainer,
        public_evaluator=_StubEvaluator({"public": {"mAP": 0.80, "Rank-1": 0.88}}),
        own_evaluator=_StubEvaluator({"public": {"mAP": 0.20, "Rank-1": 0.30}}),
        model_loader=lambda _ckpt: nn.Linear(4, 2),
        min_own_map=0.40,
    )
    with pytest.raises(ModelEvaluationFailed) as exc_info:
        pipeline.run()
    assert exc_info.value.gate_report["passed"] is False
