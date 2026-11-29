"""Abstract base class for long-running async ML workers."""

from __future__ import annotations

import asyncio
import logging
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass

logger = logging.getLogger(__name__)


@dataclass
class WorkerMetricsSnapshot:
    camera_id: str
    window_seconds: float
    fps_in: float
    kept: int
    skipped: int
    dropped: int
    avg_publish_latency_ms: float


class WorkerMetrics:
    """Thread-safe/async-safe per-worker counters with 30 s window snapshots."""

    def __init__(self, camera_id: str) -> None:
        self.camera_id = camera_id
        self.frames_in = 0
        self.kept = 0
        self.skipped = 0
        self.dropped = 0
        self.publish_latency_ms_sum = 0.0
        self.publish_count = 0
        self._window_started_at = time.monotonic()

    def record_in(self) -> None:
        self.frames_in += 1

    def record_kept(self, publish_latency_ms: float) -> None:
        self.kept += 1
        self.publish_count += 1
        self.publish_latency_ms_sum += publish_latency_ms

    def record_skipped(self) -> None:
        self.skipped += 1

    def record_dropped(self, count: int = 1) -> None:
        self.dropped += count

    def snapshot_and_reset(self) -> WorkerMetricsSnapshot:
        now = time.monotonic()
        elapsed = max(0.001, now - self._window_started_at)
        avg_lat = (
            self.publish_latency_ms_sum / self.publish_count if self.publish_count > 0 else 0.0
        )
        snap = WorkerMetricsSnapshot(
            camera_id=self.camera_id,
            window_seconds=elapsed,
            fps_in=self.frames_in / elapsed,
            kept=self.kept,
            skipped=self.skipped,
            dropped=self.dropped,
            avg_publish_latency_ms=avg_lat,
        )
        self.frames_in = 0
        self.kept = 0
        self.skipped = 0
        self.dropped = 0
        self.publish_latency_ms_sum = 0.0
        self.publish_count = 0
        self._window_started_at = now
        return snap


class BaseWorker(ABC):
    """Base lifecycle for async workers: start, stop, loop, and metrics."""

    def __init__(self, name: str, *, metrics_interval_seconds: float = 30.0) -> None:
        self.name = name
        self._running = False
        self._task: asyncio.Task[None] | None = None
        self._metrics = WorkerMetrics(name)
        self._metrics_interval_seconds = metrics_interval_seconds
        self._last_metrics_log = time.monotonic()

    @property
    def is_running(self) -> bool:
        return self._running

    def metrics(self) -> WorkerMetrics:
        return self._metrics

    async def start(self) -> None:
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self.loop(), name=f"worker:{self.name}")

    async def stop(self) -> None:
        self._running = False
        if self._task is not None:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    def maybe_log_metrics(self) -> WorkerMetricsSnapshot | None:
        now = time.monotonic()
        if now - self._last_metrics_log < self._metrics_interval_seconds:
            return None
        self._last_metrics_log = now
        snap = self._metrics.snapshot_and_reset()
        logger.info(
            "sampler_metrics camera=%s window_s=%.1f fps_in=%.2f kept=%d "
            "skipped=%d dropped=%d publish_latency_ms=%.2f",
            snap.camera_id,
            snap.window_seconds,
            snap.fps_in,
            snap.kept,
            snap.skipped,
            snap.dropped,
            snap.avg_publish_latency_ms,
        )
        return snap

    async def loop(self) -> None:
        logger.info("Worker started: %s", self.name)
        try:
            while self._running:
                try:
                    await self.run_once()
                except asyncio.CancelledError:
                    raise
                except Exception:
                    logger.exception("Unhandled error in worker %s", self.name)
                    await asyncio.sleep(1.0)
                self.maybe_log_metrics()
        finally:
            logger.info("Worker stopped: %s", self.name)

    @abstractmethod
    async def run_once(self) -> None:
        """Execute a single iteration of the worker loop."""
