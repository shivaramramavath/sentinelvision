from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Callable, Iterable


@dataclass(frozen=True)
class ReplayFrame:
    camera_id: str
    ts_ms: int
    payload: dict


class RealTimeReplayTool:
    """Feeds recorded frames through the real pipeline at real-time (1/fps) pace."""

    def __init__(self, fps: float = 4.0, pace_realtime: bool = True) -> None:
        if fps <= 0:
            raise ValueError("fps must be positive")
        self.interval_sec = 1.0 / fps
        self.pace_realtime = pace_realtime

    def replay(
        self,
        frames: Iterable[ReplayFrame],
        process_fn: Callable[[ReplayFrame], float | None],
    ) -> list[float]:
        latencies_ms: list[float] = []
        for frame in frames:
            t0 = time.perf_counter()
            alert_latency = process_fn(frame)
            if alert_latency is not None:
                latencies_ms.append(float(alert_latency))
            if self.pace_realtime:
                elapsed = time.perf_counter() - t0
                remaining = self.interval_sec - elapsed
                if remaining > 0:
                    time.sleep(remaining)
        return latencies_ms
