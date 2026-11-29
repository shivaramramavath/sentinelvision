"""ReidTrainer extending BaseModelTrainer with ID + batch-hard triplet loss and AMP."""

from __future__ import annotations

import math
from collections.abc import Callable
from typing import Any

import torch
import torch.nn as nn
import torch.nn.functional as F

from src.core.base_evaluator import BaseEvaluator
from src.core.base_trainer import BaseModelTrainer, TrainConfig
from src.infrastructure.tracking.tracker import IExperimentTracker
from src.models.deep_learning.reid import OsnetReidModel


class LabelSmoothingCrossEntropy(nn.Module):
    """Cross-entropy loss with label smoothing."""

    def __init__(self, smoothing: float = 0.1) -> None:
        super().__init__()
        self.smoothing = min(0.99, max(0.0, smoothing))

    def forward(self, logits: torch.Tensor, targets: torch.Tensor) -> torch.Tensor:
        log_probs = F.log_softmax(logits, dim=-1)
        nll = -log_probs.gather(dim=-1, index=targets.unsqueeze(1)).squeeze(1)
        smooth_loss = -log_probs.mean(dim=-1)
        return ((1.0 - self.smoothing) * nll + self.smoothing * smooth_loss).mean()


class BatchHardTripletLoss(nn.Module):
    """Batch-hard triplet margin loss over pairwise Euclidean distances."""

    def __init__(self, margin: float = 0.3) -> None:
        super().__init__()
        self.margin = margin

    def forward(self, embeddings: torch.Tensor, labels: torch.Tensor) -> torch.Tensor:
        dist = torch.cdist(embeddings, embeddings, p=2)
        n = labels.size(0)
        same_id = labels.unsqueeze(0) == labels.unsqueeze(1)
        eye = torch.eye(n, dtype=torch.bool, device=labels.device)
        pos_mask = same_id & ~eye
        neg_mask = ~same_id

        if not pos_mask.any() or not neg_mask.any():
            return embeddings.sum() * 0.0

        hardest_pos = (dist * pos_mask.float()).max(dim=1).values
        inf_fill = torch.full_like(dist, 1e6)
        hardest_neg = torch.where(neg_mask, dist, inf_fill).min(dim=1).values
        loss = F.relu(hardest_pos - hardest_neg + self.margin)
        valid = pos_mask.any(dim=1)
        return loss[valid].mean() if valid.any() else embeddings.sum() * 0.0


class ReidTrainer(BaseModelTrainer):
    """OSNet Re-ID trainer with Adam, warmup + cosine schedule, AMP, and evaluator."""

    def __init__(
        self,
        tracker: IExperimentTracker,
        config: TrainConfig,
        *,
        num_classes: int,
        batch_provider: Callable[[int], list[tuple[torch.Tensor, torch.Tensor]]],
        evaluator: BaseEvaluator | None = None,
        device: str = "cpu",
        use_amp: bool = False,
        warmup_epochs: int = 5,
    ) -> None:
        super().__init__(tracker, config)
        self._num_classes = num_classes
        self._batch_provider = batch_provider
        self._evaluator = evaluator
        self._device = torch.device(device)
        self._use_amp = use_amp and self._device.type == "cuda"
        self._warmup_epochs = max(0, warmup_epochs)

        self._id_loss = LabelSmoothingCrossEntropy(smoothing=config.label_smoothing)
        self._triplet_loss = BatchHardTripletLoss(margin=config.margin)
        self._optimizer: torch.optim.Optimizer | None = None
        self._scheduler: torch.optim.lr_scheduler.LambdaLR | None = None
        self._scaler: Any = None

    def build_model(self) -> nn.Module:
        model = OsnetReidModel(
            num_classes=self._num_classes,
            backbone_name=self._config.backbone,
            pretrained=False,
        ).to(self._device)
        self._optimizer = torch.optim.Adam(
            model.parameters(), lr=self._config.lr, weight_decay=5e-4
        )
        total_epochs = max(1, self._config.epochs)
        warmup = min(self._warmup_epochs, total_epochs - 1) if total_epochs > 1 else 0

        def lr_lambda(epoch_idx: int) -> float:
            if warmup > 0 and epoch_idx < warmup:
                return float(epoch_idx + 1) / float(warmup)
            progress = float(epoch_idx - warmup) / float(max(1, total_epochs - warmup))
            return 0.5 * (1.0 + math.cos(math.pi * min(1.0, progress)))

        self._scheduler = torch.optim.lr_scheduler.LambdaLR(self._optimizer, lr_lambda=lr_lambda)
        self._scaler = torch.amp.GradScaler("cuda", enabled=self._use_amp)
        return model

    def train_epoch(self, epoch: int) -> dict[str, float]:
        assert self._model is not None and self._optimizer is not None
        self._model.train()
        total_loss = 0.0
        total_id = 0.0
        total_tri = 0.0
        steps = 0

        for images, labels in self._batch_provider(epoch):
            images = images.to(self._device)
            labels = labels.to(self._device)
            self._optimizer.zero_grad()

            with torch.amp.autocast(device_type=self._device.type, enabled=self._use_amp):
                logits, feats = self._model(images)
                loss_id = self._id_loss(logits, labels)
                loss_tri = self._triplet_loss(feats, labels)
                loss = loss_id + loss_tri

            if self._use_amp and self._scaler is not None:
                self._scaler.scale(loss).backward()
                self._scaler.step(self._optimizer)
                self._scaler.update()
            else:
                loss.backward()
                self._optimizer.step()

            total_loss += float(loss.item())
            total_id += float(loss_id.item())
            total_tri += float(loss_tri.item())
            steps += 1

        if self._scheduler is not None:
            self._scheduler.step()

        denom = max(1, steps)
        lr = float(self._optimizer.param_groups[0]["lr"])
        return {
            "train_loss": total_loss / denom,
            "id_loss": total_id / denom,
            "triplet_loss": total_tri / denom,
            "lr": lr,
        }

    def validate(self, epoch: int) -> dict[str, float]:
        del epoch
        assert self._model is not None
        if self._evaluator is None:
            return {"val_mAP": 0.0, "val_Rank-1": 0.0}
        raw = self._evaluator.evaluate(self._model, "val")
        return {f"val_{k}": float(v) for k, v in raw.items()}
