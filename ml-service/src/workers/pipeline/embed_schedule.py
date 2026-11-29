"""EmbedSchedule strategy: track start, >=20% quality gain, 2s/10s cadence."""

from __future__ import annotations

from typing import Protocol, runtime_checkable

from src.workers.pipeline.track_state import TrackState


@runtime_checkable
class EmbedSchedule(Protocol):
    def should_embed(self, state: TrackState, now_ts: int, quality_gain: float) -> bool: ...


class TimedEmbedSchedule:
    """Embeds at track start, on >=20% quality gain, every 2s for 10s, then every 10s."""

    def __init__(
        self,
        *,
        quality_gain_threshold: float = 0.20,
        early_window_ms: int = 10_000,
        early_interval_ms: int = 2_000,
        steady_interval_ms: int = 10_000,
    ) -> None:
        self._quality_gain_threshold = quality_gain_threshold
        self._early_window_ms = early_window_ms
        self._early_interval_ms = early_interval_ms
        self._steady_interval_ms = steady_interval_ms

    def should_embed(self, state: TrackState, now_ts: int, quality_gain: float) -> bool:
        if state.last_embed_ts <= 0:
            return True
        if quality_gain >= self._quality_gain_threshold:
            return True

        elapsed_since_embed = now_ts - state.last_embed_ts
        track_age = now_ts - state.first_ts
        interval = (
            self._early_interval_ms
            if track_age <= self._early_window_ms
            else self._steady_interval_ms
        )
        return elapsed_since_embed >= interval
