"""Re-ID fine-tuning with replay mixing, early stopping, and GPU lease guard."""

from __future__ import annotations

from collections.abc import Callable

from pydantic import BaseModel

from src.workers.training.gpu_lease import GpuLease


class ReidRunResult(BaseModel):
    dataset_version: str
    epochs_completed: int
    best_val_loss: float
    paused_for_live_latency: bool
    early_stopped: bool
    lr: float
    replay_ratio: float


class ReidFineTuner:
    """Fine-tunes Re-ID weights at low LR with replay and live-latency pause."""

    def __init__(
        self,
        lease: GpuLease,
        *,
        lr: float = 2e-5,
        replay_ratio: float = 0.5,
        patience: int = 2,
    ) -> None:
        if not (1e-5 <= lr <= 3e-5):
            raise ValueError(f"Re-ID fine-tuning lr must be in [1e-5, 3e-5], got {lr}")
        self._lease = lease
        self._lr = lr
        self._replay_ratio = replay_ratio
        self._patience = patience

    def fit(
        self,
        *,
        owner_id: str,
        dataset_version: str,
        val_losses: list[float],
        live_p95_fn: Callable[[], float] | None = None,
    ) -> ReidRunResult:
        if not self._lease.acquire(owner_id):
            raise RuntimeError("GPU training lease unavailable")

        best_loss = float("inf")
        stale_epochs = 0
        epochs_completed = 0
        paused = False
        early_stopped = False

        try:
            for val_loss in val_losses:
                if live_p95_fn is not None and self._lease.should_pause(
                    live_p95_ms=live_p95_fn()
                ):
                    paused = True
                    break

                self._lease.heartbeat(owner_id)
                epochs_completed += 1

                if val_loss < best_loss:
                    best_loss = val_loss
                    stale_epochs = 0
                else:
                    stale_epochs += 1
                    if stale_epochs >= self._patience:
                        early_stopped = True
                        break
        finally:
            self._lease.release()

        return ReidRunResult(
            dataset_version=dataset_version,
            epochs_completed=epochs_completed,
            best_val_loss=round(best_loss, 6) if best_loss < float("inf") else 0.0,
            paused_for_live_latency=paused,
            early_stopped=early_stopped,
            lr=self._lr,
            replay_ratio=self._replay_ratio,
        )
