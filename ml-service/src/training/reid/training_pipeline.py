"""Cross-domain Re-ID training pipeline (public -> own eval -> optional fine-tune)."""

from __future__ import annotations

from collections.abc import Callable
from pathlib import Path
from typing import Any

import torch.nn as nn

from src.core.base_evaluator import BaseEvaluator
from src.core.base_pipeline import BasePipeline
from src.core.base_trainer import BaseModelTrainer, TrainResult
from src.infrastructure.tracking.tracker import IExperimentTracker


class ModelEvaluationFailed(RuntimeError):
    """Raised when a trained model fails validation gates and must not be registered."""

    def __init__(self, message: str, gate_report: dict[str, Any]) -> None:
        super().__init__(message)
        self.gate_report = gate_report


class TrainingPipeline(BasePipeline):
    """Orchestrates public training, own-split gap measurement, and optional fine-tuning."""

    def __init__(
        self,
        *,
        tracker: IExperimentTracker,
        public_trainer: BaseModelTrainer,
        public_evaluator: BaseEvaluator,
        own_evaluator: BaseEvaluator,
        model_loader: Callable[[Path], nn.Module],
        finetune_trainer_factory: Callable[[Path], BaseModelTrainer] | None = None,
        min_own_map: float = 0.0,
    ) -> None:
        self._tracker = tracker
        self._public_trainer = public_trainer
        self._public_evaluator = public_evaluator
        self._own_evaluator = own_evaluator
        self._model_loader = model_loader
        self._finetune_factory = finetune_trainer_factory
        self._min_own_map = min_own_map

    def run(self) -> dict[str, Any]:
        public_result: TrainResult = self._public_trainer.fit()
        assert public_result.best_checkpoint is not None
        public_model = self._model_loader(public_result.best_checkpoint)

        public_metrics = self._public_evaluator.evaluate(public_model, "val")
        own_before = self._own_evaluator.evaluate(public_model, "val")

        gap_map = float(public_metrics.get("mAP", 0.0)) - float(own_before.get("mAP", 0.0))
        gap_rank1 = float(public_metrics.get("Rank-1", 0.0)) - float(own_before.get("Rank-1", 0.0))
        self._tracker.log_metrics(
            {
                "public_val_mAP": float(public_metrics.get("mAP", 0.0)),
                "public_val_Rank1": float(public_metrics.get("Rank-1", 0.0)),
                "own_val_mAP_before": float(own_before.get("mAP", 0.0)),
                "own_val_Rank1_before": float(own_before.get("Rank-1", 0.0)),
                "domain_gap_mAP": gap_map,
                "domain_gap_Rank1": gap_rank1,
            }
        )

        chosen_ckpt = public_result.best_checkpoint
        chosen_own = own_before
        finetuned = False

        if self._finetune_factory is not None:
            ft_trainer = self._finetune_factory(public_result.best_checkpoint)
            ft_result = ft_trainer.fit()
            if ft_result.best_checkpoint is not None:
                ft_model = self._model_loader(ft_result.best_checkpoint)
                own_after = self._own_evaluator.evaluate(ft_model, "val")
                self._tracker.log_metrics(
                    {
                        "own_val_mAP_after": float(own_after.get("mAP", 0.0)),
                        "own_val_Rank1_after": float(own_after.get("Rank-1", 0.0)),
                    }
                )
                # Select checkpoint strictly by validation mAP.
                if float(own_after.get("mAP", 0.0)) > float(own_before.get("mAP", 0.0)):
                    chosen_ckpt = ft_result.best_checkpoint
                    chosen_own = own_after
                    finetuned = True

        final_own_map = float(chosen_own.get("mAP", 0.0))
        if final_own_map < self._min_own_map:
            report = {
                "passed": False,
                "ownValMap": final_own_map,
                "minOwnMap": self._min_own_map,
                "publicVal": public_metrics,
                "ownVal": chosen_own,
            }
            raise ModelEvaluationFailed(
                f"Own-split val mAP {final_own_map:.4f} < gate {self._min_own_map:.4f}",
                gate_report=report,
            )

        return {
            "chosenCheckpoint": str(chosen_ckpt),
            "finetuned": finetuned,
            "publicVal": public_metrics,
            "ownVal": chosen_own,
            "domainGap": {"mAP": gap_map, "Rank-1": gap_rank1},
        }
