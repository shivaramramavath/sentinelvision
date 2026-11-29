"""DynamicBatcher grouping crops up to batch_size=16 or max_wait_ms=20 (optional FP16)."""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

import numpy as np


@dataclass(frozen=True)
class BatchItem:
    track_id: str
    modality: Literal["face", "reid"]
    crop: np.ndarray
    ts_ms: int


class DynamicBatcher:
    """Collects crops and flushes when batch reaches 16 items or 20 ms elapses."""

    def __init__(
        self,
        *,
        max_batch_size: int = 16,
        max_wait_ms: int = 20,
        fp16: bool = False,
        clock_ms: Callable[[], int] | None = None,
    ) -> None:
        self.max_batch_size = max(1, max_batch_size)
        self.max_wait_ms = max(1, max_wait_ms)
        self.fp16 = fp16
        self._clock_ms = clock_ms or (lambda: int(time.monotonic() * 1000))
        self._items: list[BatchItem] = []
        self._first_added_ms: int | None = None

    def __len__(self) -> int:
        return len(self._items)

    def add(self, item: BatchItem) -> list[BatchItem] | None:
        now = self._clock_ms()
        if not self._items:
            self._first_added_ms = now
        self._items.append(item)
        if len(self._items) >= self.max_batch_size:
            return self.flush_all()
        return None

    def flush_ready(self) -> list[BatchItem]:
        if not self._items or self._first_added_ms is None:
            return []
        now = self._clock_ms()
        elapsed = now - self._first_added_ms
        if len(self._items) >= self.max_batch_size or elapsed >= self.max_wait_ms:
            return self.flush_all()
        return []

    def flush_all(self) -> list[BatchItem]:
        batch = list(self._items)
        self._items.clear()
        self._first_added_ms = None
        return batch
