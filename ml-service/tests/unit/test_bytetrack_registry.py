"""Unit tests for ByteTrackTracker, TrackerRegistry, and TrackStage."""

from __future__ import annotations

from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stages.track import TrackStage
from src.models.contracts import Box
from src.workers.pipeline.tracker_registry import ByteTrackTracker, TrackerRegistry


def test_bytetrack_keeps_stable_ids_in_multiperson_clip_and_recovers_low_score() -> None:
    tracker = ByteTrackTracker("cam-1", gap_reset_ms=10_000)

    # Frame 1: two people separated horizontally.
    t1 = tracker.update(
        [
            Box(x1=10, y1=20, x2=60, y2=180, score=0.90),
            Box(x1=200, y1=20, x2=250, y2=180, score=0.88),
        ],
        ts=1000,
    )
    assert [b.track_id for b in t1] == ["cam-1-1", "cam-1-2"]

    # Frame 2: person 1 moves slightly and has a low-score detection (ByteTrack recovery).
    t2 = tracker.update(
        [
            Box(x1=15, y1=20, x2=65, y2=180, score=0.30),
            Box(x1=205, y1=20, x2=255, y2=180, score=0.91),
        ],
        ts=1200,
    )
    ids_by_x = {round(b.x1): b.track_id for b in t2}
    assert ids_by_x[15] == "cam-1-1"
    assert ids_by_x[205] == "cam-1-2"

    # Long gap resets tracker and spawns fresh track IDs.
    t3 = tracker.update([Box(x1=15, y1=20, x2=65, y2=180, score=0.90)], ts=20_000)
    assert t3[0].track_id == "cam-1-3"


def test_tracker_registry_lru_eviction_and_track_stage() -> None:
    registry = TrackerRegistry(max_trackers=2)
    stage = TrackStage(registry)

    stage.process(
        PipelineContext(
            "e1",
            "cam-a",
            100,
            frame=object(),
            data={"person_boxes": [Box(x1=0, y1=0, x2=50, y2=100, score=0.9)]},
        )
    )
    registry.get_or_create("cam-b")
    # Touch cam-a so cam-b becomes LRU.
    registry.get_or_create("cam-a")
    registry.get_or_create("cam-c")

    assert registry.camera_ids() == ["cam-a", "cam-c"]
