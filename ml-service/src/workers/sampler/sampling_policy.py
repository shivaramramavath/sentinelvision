"""Adaptive sampling rate strategy (2-8 fps) driven by motion, backlog, and CPU."""

from __future__ import annotations

import os
from collections.abc import Callable
from typing import Protocol, runtime_checkable


@runtime_checkable
class SamplingPolicy(Protocol):
    def target_fps(self, camera_id: str, motion: float, backlog: int) -> float: ...


def _default_cpu_ratio() -> float:
    if hasattr(os, "getloadavg"):
        try:
            load1, _, _ = os.getloadavg()
            cpus = max(1, os.cpu_count() or 1)
            return min(1.0, max(0.0, load1 / cpus))
        except OSError:
            return 0.0
    return 0.0


class AdaptiveSamplingPolicy:
    """Computes target fps in [2, 8] from motion intensity, backlog, and CPU load."""

    def __init__(
        self,
        *,
        min_fps: float = 2.0,
        max_fps: float = 8.0,
        motion_threshold: float = 12.0,
        motion_saturation: float = 36.0,
        backlog_soft_limit: int = 50,
        backlog_hard_limit: int = 200,
        cpu_ratio_provider: Callable[[], float] | None = None,
    ) -> None:
        self._min_fps = min_fps
        self._max_fps = max_fps
        self._motion_threshold = motion_threshold
        self._motion_saturation = max(motion_threshold + 1.0, motion_saturation)
        self._backlog_soft_limit = max(1, backlog_soft_limit)
        self._backlog_hard_limit = max(self._backlog_soft_limit + 1, backlog_hard_limit)
        self._cpu_ratio = cpu_ratio_provider or _default_cpu_ratio

    def target_fps(self, camera_id: str, motion: float, backlog: int) -> float:
        del camera_id
        if backlog >= self._backlog_hard_limit:
            return self._min_fps

        # Scale motion [0..motion_saturation] into [min_fps..max_fps].
        if motion <= self._motion_threshold:
            motion_ratio = 0.0
        else:
            span = self._motion_saturation - self._motion_threshold
            motion_ratio = min(1.0, max(0.0, (motion - self._motion_threshold) / span))
        fps = self._min_fps + motion_ratio * (self._max_fps - self._min_fps)

        # Apply backpressure penalty above soft backlog limit.
        if backlog > self._backlog_soft_limit:
            pressure = min(
                1.0,
                (backlog - self._backlog_soft_limit)
                / (self._backlog_hard_limit - self._backlog_soft_limit),
            )
            fps = self._min_fps + (fps - self._min_fps) * (1.0 - pressure)

        # Apply CPU pressure penalty above 75% load.
        cpu = min(1.0, max(0.0, self._cpu_ratio()))
        if cpu > 0.75:
            cpu_penalty = min(1.0, (cpu - 0.75) / 0.25)
            fps = self._min_fps + (fps - self._min_fps) * (1.0 - 0.7 * cpu_penalty)

        return round(min(self._max_fps, max(self._min_fps, fps)), 3)
