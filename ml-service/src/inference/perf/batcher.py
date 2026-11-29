"""Future-based DynamicBatcher (max_batch_size=16, max_wait_ms=20, optional FP16)."""

from __future__ import annotations

import threading
import time
from collections.abc import Callable
from concurrent.futures import Future
from typing import Any

import numpy as np


class DynamicBatcher:
    """Collects inference items and dispatches batches up to 16 items or 20 ms wait."""

    def __init__(
        self,
        worker_fn: Callable[[list[Any]], list[Any]],
        *,
        max_batch_size: int = 16,
        max_wait_ms: int = 20,
        fp16: bool = False,
    ) -> None:
        self._worker_fn = worker_fn
        self.max_batch_size = max(1, max_batch_size)
        self.max_wait_ms = max(1, max_wait_ms)
        self.fp16 = fp16

        self._lock = threading.Lock()
        self._cv = threading.Condition(self._lock)
        self._queue: list[tuple[Any, Future[Any]]] = []
        self._closed = False
        self._thread = threading.Thread(target=self._loop, daemon=True, name="dynamic-batcher")
        self._thread.start()

    def submit(self, item: Any) -> Future[Any]:
        """Submit one item for batched inference and return a Future for its result."""
        fut: Future[Any] = Future()
        with self._cv:
            if self._closed:
                fut.set_exception(RuntimeError("DynamicBatcher is closed"))
                return fut
            if self.fp16 and isinstance(item, np.ndarray) and item.dtype == np.float32:
                item = item.astype(np.float16)
            self._queue.append((item, fut))
            self._cv.notify_all()
        return fut

    def _loop(self) -> None:
        wait_s = self.max_wait_ms / 1000.0
        while True:
            batch: list[tuple[Any, Future[Any]]] = []
            with self._cv:
                while not self._queue and not self._closed:
                    self._cv.wait()
                if not self._queue and self._closed:
                    return
                deadline = time.monotonic() + wait_s
                while len(self._queue) < self.max_batch_size and not self._closed:
                    remaining = deadline - time.monotonic()
                    if remaining <= 0:
                        break
                    self._cv.wait(timeout=remaining)
                batch = self._queue[: self.max_batch_size]
                del self._queue[: self.max_batch_size]

            items = [item for item, _ in batch]
            try:
                results = self._worker_fn(items)
                if len(results) != len(batch):
                    raise RuntimeError(
                        f"Batch worker returned {len(results)} results for {len(batch)} items"
                    )
                for (_, fut), res in zip(batch, results, strict=True):
                    if not fut.done():
                        fut.set_result(res)
            except Exception as exc:
                for _, fut in batch:
                    if not fut.done():
                        fut.set_exception(exc)

    def close(self, *, wait: bool = True) -> None:
        with self._cv:
            self._closed = True
            self._cv.notify_all()
        if wait and self._thread.is_alive():
            self._thread.join(timeout=2.0)
