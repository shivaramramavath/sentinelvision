"""In-memory-only TrackState and 2-minute privacy expiry sweeper."""

from __future__ import annotations

from dataclasses import dataclass, field

import numpy as np


@dataclass
class CropRecord:
    crop: np.ndarray
    quality: float
    ts_ms: int
    mf: bool = False
    pose_bin: str = "frontal"


@dataclass
class TrackState:
    track_id: str
    camera_id: str
    first_ts: int
    last_ts: int
    frames: int = 0
    best_faces: list[CropRecord] = field(default_factory=list)
    best_bodies: list[CropRecord] = field(default_factory=list)
    last_face_emb: np.ndarray | None = None
    last_body_emb: np.ndarray | None = None
    last_embed_ts: int = 0

    def add_face_crop(self, record: CropRecord, *, max_crops: int = 3) -> None:
        self.best_faces.append(record)
        self.best_faces.sort(key=lambda r: r.quality, reverse=True)
        if len(self.best_faces) > max_crops:
            del self.best_faces[max_crops:]

    def add_body_crop(self, record: CropRecord, *, max_crops: int = 3) -> None:
        self.best_bodies.append(record)
        self.best_bodies.sort(key=lambda r: r.quality, reverse=True)
        if len(self.best_bodies) > max_crops:
            del self.best_bodies[max_crops:]

    def best_quality(self) -> float:
        best_face = self.best_faces[0].quality if self.best_faces else 0.0
        best_body = self.best_bodies[0].quality if self.best_bodies else 0.0
        return max(best_face, best_body)


class TrackStateStore:
    """Process-local in-memory store for active tracks; crops never leave memory here."""

    def __init__(self, *, max_unseen_ms: int = 120_000) -> None:
        self._max_unseen_ms = max_unseen_ms
        self._states: dict[str, TrackState] = {}

    def __len__(self) -> int:
        return len(self._states)

    def get(self, track_id: str) -> TrackState | None:
        return self._states.get(track_id)

    def get_or_create(self, camera_id: str, track_id: str, ts_ms: int) -> TrackState:
        state = self._states.get(track_id)
        if state is None:
            state = TrackState(
                track_id=track_id,
                camera_id=camera_id,
                first_ts=ts_ms,
                last_ts=ts_ms,
                frames=1,
            )
            self._states[track_id] = state
            return state
        state.last_ts = max(state.last_ts, ts_ms)
        state.frames += 1
        return state

    def sweep_expired(self, now_ms: int, *, ttl_ms: int | None = None) -> int:
        limit = self._max_unseen_ms if ttl_ms is None else ttl_ms
        expired_ids = [
            tid for tid, state in self._states.items() if (now_ms - state.last_ts) >= limit
        ]
        for tid in expired_ids:
            del self._states[tid]
        return len(expired_ids)

    def clear(self) -> None:
        self._states.clear()
