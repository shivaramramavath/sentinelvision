"""OSNet Re-ID model definition with BNNeck and ID classification head."""

from __future__ import annotations

import torch
import torch.nn as nn
import torch.nn.functional as F


class _LightOsnetBackbone(nn.Module):
    """Lightweight depthwise-separable CNN backbone matching 512-d Re-ID embedding shape."""

    def __init__(self, embedding_dim: int = 512) -> None:
        super().__init__()
        self.stem = nn.Sequential(
            nn.Conv2d(3, 32, kernel_size=3, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(32),
            nn.ReLU(inplace=True),
            nn.Conv2d(32, 64, kernel_size=3, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(64),
            nn.ReLU(inplace=True),
            nn.Conv2d(64, 128, kernel_size=3, stride=2, padding=1, bias=False),
            nn.BatchNorm2d(128),
            nn.ReLU(inplace=True),
            nn.AdaptiveAvgPool2d((1, 1)),
        )
        self.fc = nn.Linear(128, embedding_dim)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        feat = self.stem(x).flatten(1)
        return self.fc(feat)


class OsnetReidModel(nn.Module):
    """OSNet Re-ID network with optional torchreid backbone, BNNeck, and ID head."""

    def __init__(
        self,
        num_classes: int,
        *,
        embedding_dim: int = 512,
        backbone_name: str = "osnet_x1_0",
        pretrained: bool = False,
    ) -> None:
        super().__init__()
        self.embedding_dim = embedding_dim
        self.backbone = self._build_backbone(backbone_name, embedding_dim, pretrained)
        self.bottleneck = nn.BatchNorm1d(embedding_dim)
        self.bottleneck.bias.requires_grad_(False)
        self.classifier = nn.Linear(embedding_dim, max(1, num_classes), bias=False)

    @staticmethod
    def _build_backbone(name: str, embedding_dim: int, pretrained: bool) -> nn.Module:
        if pretrained:
            try:
                import torchreid  # type: ignore[import-not-found]

                return torchreid.models.build_model(
                    name=name,
                    num_classes=embedding_dim,
                    pretrained=True,
                )
            except Exception:
                pass
        return _LightOsnetBackbone(embedding_dim=embedding_dim)

    def forward(self, x: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor] | torch.Tensor:
        feat = self.backbone(x)
        if isinstance(feat, tuple):
            feat = feat[0]
        bn_feat = self.bottleneck(feat)
        if self.training:
            logits = self.classifier(bn_feat)
            return logits, feat
        return F.normalize(bn_feat, p=2, dim=1)
