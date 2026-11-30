"""Fusion and calibration retraining with replay mixing and MLflow logging."""

from __future__ import annotations

import numpy as np
from pydantic import BaseModel


class FusionRunResult(BaseModel):
    dataset_version: str
    total_samples: int
    replay_samples: int
    new_samples: int
    weights: list[float]
    bias: float
    mlflow_run_id: str | None = None


def mix_with_replay(
    new_x: np.ndarray,
    new_y: np.ndarray,
    replay_x: np.ndarray,
    replay_y: np.ndarray,
    *,
    replay_ratio: float = 0.5,
) -> tuple[np.ndarray, np.ndarray]:
    """Mixes original training/calibration samples with new gold labels."""
    if replay_x.size == 0 or replay_ratio <= 0.0:
        return new_x, new_y
    take = max(1, min(len(replay_x), int(round(len(new_x) * replay_ratio))))
    x_mix = np.concatenate([new_x, replay_x[:take]], axis=0)
    y_mix = np.concatenate([new_y, replay_y[:take]], axis=0)
    return x_mix, y_mix


class FusionRetrainer:
    """Retrains linear/logistic fusion weights + temperature scaling with replay."""

    def __init__(self, *, replay_ratio: float = 0.5, lr: float = 0.1, epochs: int = 80) -> None:
        self._replay_ratio = replay_ratio
        self._lr = lr
        self._epochs = epochs

    def fit(
        self,
        *,
        dataset_version: str,
        new_x: np.ndarray,
        new_y: np.ndarray,
        replay_x: np.ndarray,
        replay_y: np.ndarray,
        mlflow_run_id: str | None = None,
    ) -> FusionRunResult:
        x_mix, y_mix = mix_with_replay(
            new_x, new_y, replay_x, replay_y, replay_ratio=self._replay_ratio
        )
        n_features = x_mix.shape[1]
        w = np.zeros(n_features, dtype=np.float64)
        b = 0.0

        for _ in range(self._epochs):
            logits = np.clip(x_mix @ w + b, -20.0, 20.0)
            probs = 1.0 / (1.0 + np.exp(-logits))
            err = probs - y_mix
            w -= self._lr * ((x_mix.T @ err) / max(1, len(x_mix)))
            b -= self._lr * float(np.mean(err))

        return FusionRunResult(
            dataset_version=dataset_version,
            total_samples=int(len(x_mix)),
            replay_samples=int(len(x_mix) - len(new_x)),
            new_samples=int(len(new_x)),
            weights=[round(float(v), 6) for v in w],
            bias=round(float(b), 6),
            mlflow_run_id=mlflow_run_id,
        )
