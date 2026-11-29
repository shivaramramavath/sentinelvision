"""CorroborationPolicy: 2 independent frames or 1 high-quality face, with band-upgrade dedup."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol, runtime_checkable

from src.inference.matching.thresholds import Band

_BAND_RANK: dict[Band, int] = {
    "below": 0,
    "low": 1,
    "medium": 2,
    "high": 3,
}


@dataclass(frozen=True)
class FrameHit:
    ts_ms: int
    band: Band
    modalities: set[str]
    face_quality: float = 0.0
    body_quality: float = 0.0


@runtime_checkable
class CorroborationPolicy(Protocol):
    def update(self, key: tuple[str, str], hit: FrameHit) -> bool: ...


@dataclass
class _CorroborationState:
    hit_timestamps: list[int] = field(default_factory=list)
    emitted_band: Band | None = None


class FrameCorroboration:
    """Requires >=2 independent frames (or 1 high-quality face match); deduplicates re-emission."""

    def __init__(
        self,
        *,
        min_gap_ms: int = 250,
        min_frames: int = 2,
        high_face_quality: float = 0.80,
    ) -> None:
        self._min_gap_ms = min_gap_ms
        self._min_frames = min_frames
        self._high_face_quality = high_face_quality
        self._states: dict[tuple[str, str], _CorroborationState] = {}

    def update(self, key: tuple[str, str], hit: FrameHit) -> bool:
        if hit.band == "below":
            return False

        state = self._states.setdefault(key, _CorroborationState())
        if not state.hit_timestamps or (hit.ts_ms - state.hit_timestamps[-1]) >= self._min_gap_ms:
            state.hit_timestamps.append(hit.ts_ms)

        if state.emitted_band is not None:
            if _BAND_RANK[hit.band] > _BAND_RANK[state.emitted_band]:
                state.emitted_band = hit.band
                return True
            return False

        is_reid_only = hit.modalities == {"reid"}
        one_high_face = (
            not is_reid_only
            and "face" in hit.modalities
            and hit.face_quality >= self._high_face_quality
            and hit.band in ("medium", "high")
        )
        if one_high_face or len(state.hit_timestamps) >= self._min_frames:
            state.emitted_band = hit.band
            return True

        return False

    def clear_track(self, track_id: str) -> None:
        for key in [k for k in self._states if k[0] == track_id]:
            del self._states[key]
