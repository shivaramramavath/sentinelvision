"""Unit tests for TrackState top-3 crop retention and 2-minute expiry sweeper."""

from __future__ import annotations

import numpy as np

from src.workers.pipeline.track_state import CropRecord, TrackStateStore


def test_track_state_keeps_top_3_crops_per_modality() -> None:
    store = TrackStateStore()
    state = store.get_or_create("cam-1", "cam-1-1", 1000)

    for q in (0.3, 0.9, 0.5, 0.8, 0.4):
        state.add_face_crop(CropRecord(np.zeros((16, 16, 3), dtype=np.uint8), q, 1000, mf=False))
        state.add_body_crop(CropRecord(np.zeros((32, 16, 3), dtype=np.uint8), q - 0.1, 1000))

    assert [round(c.quality, 2) for c in state.best_faces] == [0.9, 0.8, 0.5]
    assert [round(c.quality, 2) for c in state.best_bodies] == [0.8, 0.7, 0.4]


def test_track_state_sweeper_releases_memory_after_2_minutes() -> None:
    store = TrackStateStore(max_unseen_ms=120_000)
    store.get_or_create("cam-1", "cam-1-1", 10_000)
    store.get_or_create("cam-1", "cam-1-2", 100_000)

    evicted = store.sweep_expired(now_ms=130_000)
    assert evicted == 1
    assert store.get("cam-1-1") is None
    assert store.get("cam-1-2") is not None
    assert len(store) == 1
