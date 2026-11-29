"""Memory limits, CUDA fraction tuning, and RSS/GPU memory leak checker."""

from __future__ import annotations

import os
import tracemalloc
from dataclasses import dataclass

from pydantic import BaseModel, Field


class MemoryLimitsConfig(BaseModel):
    max_gpu_mem_gb: float = Field(default=6.0, gt=0)
    max_tracks_per_worker: int = Field(default=1000, ge=1)
    max_crops_per_track: int = Field(default=3, ge=1)
    track_ttl_ms: int = Field(default=120_000, ge=1000)


@dataclass(frozen=True)
class MemorySample:
    step: int
    rss_mb: float
    cuda_mb: float


def _current_rss_mb() -> float:
    try:
        import psutil

        return round(psutil.Process(os.getpid()).memory_info().rss / (1024 * 1024), 3)
    except ImportError:
        if not tracemalloc.is_tracing():
            tracemalloc.start()
        current, _ = tracemalloc.get_traced_memory()
        return round(current / (1024 * 1024), 3)


def _current_cuda_mb() -> float:
    try:
        import torch

        if torch.cuda.is_available():
            return round(torch.cuda.memory_allocated() / (1024 * 1024), 3)
    except ImportError:
        pass
    return 0.0


def configure_gpu_memory_fraction(fraction: float) -> bool:
    """Cap per-process CUDA memory fraction if torch+CUDA are available."""
    clamped = min(1.0, max(0.05, fraction))
    try:
        import torch

        if torch.cuda.is_available():
            torch.cuda.set_per_process_memory_fraction(clamped)
            return True
    except ImportError:
        pass
    return False


class MemoryLeakChecker:
    """Tracks RSS and CUDA allocated memory across iterations to detect leaks."""

    def __init__(self) -> None:
        self.samples: list[MemorySample] = []

    def sample(self, step: int | None = None) -> MemorySample:
        idx = len(self.samples) if step is None else step
        s = MemorySample(step=idx, rss_mb=_current_rss_mb(), cuda_mb=_current_cuda_mb())
        self.samples.append(s)
        return s

    def growth_mb(self) -> tuple[float, float]:
        if len(self.samples) < 2:
            return 0.0, 0.0
        first, last = self.samples[0], self.samples[-1]
        return round(last.rss_mb - first.rss_mb, 3), round(last.cuda_mb - first.cuda_mb, 3)

    def is_flat(self, *, max_rss_growth_mb: float = 50.0, max_cuda_growth_mb: float = 50.0) -> bool:
        rss_growth, cuda_growth = self.growth_mb()
        return rss_growth <= max_rss_growth_mb and cuda_growth <= max_cuda_growth_mb
