"""Unit tests for GateStage, TimedEmbedSchedule, DynamicBatcher, and EmbedStage."""

from __future__ import annotations

import numpy as np

from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.gate.chain import GateChain
from src.inference.pipeline.gate.predicate import GatePredicate
from src.inference.pipeline.stages.embed import EmbedStage
from src.inference.pipeline.stages.gate import GateStage
from src.models.contracts import FaceDet
from src.workers.pipeline.batcher import BatchItem, DynamicBatcher
from src.workers.pipeline.embed_schedule import TimedEmbedSchedule
from src.workers.pipeline.track_state import TrackState, TrackStateStore
from src.workers.pipeline.tracker_registry import TrackedBox


class FakeOcclusionPredicate(GatePredicate):
    name = "occlusion"

    def __init__(self, occluded: bool) -> None:
        self._occluded = occluded

    def check(self, crop: np.ndarray, meta: dict) -> tuple[bool, float | None]:
        del crop, meta
        return (not self._occluded, 1.0 if self._occluded else 0.0)


class FakePassPredicate(GatePredicate):
    name = "pass"

    def check(self, crop: np.ndarray, meta: dict) -> tuple[bool, float | None]:
        del crop, meta
        return (True, 0.85)


class FakeEmbedder:
    embedding_dim = 512
    model_version = "fake@1"
    embedding_version = "fake@1"

    def __init__(self) -> None:
        self.calls = 0

    def embed(self, crops: np.ndarray) -> np.ndarray:
        self.calls += 1
        return np.ones((len(crops), 512), dtype=np.float32)


def test_timed_embed_schedule_rules() -> None:
    sched = TimedEmbedSchedule()
    st = TrackState(track_id="t1", camera_id="c1", first_ts=10_000, last_ts=10_000)

    # Track start.
    assert sched.should_embed(st, 10_000, 0.0) is True
    st.last_embed_ts = 10_000

    # Within first 10s: <2s skipped unless quality_gain >= 0.20.
    assert sched.should_embed(st, 11_000, 0.05) is False
    assert sched.should_embed(st, 11_000, 0.20) is True
    assert sched.should_embed(st, 12_000, 0.0) is True

    # After 10s: 10s interval applies.
    st.last_embed_ts = 22_000
    assert sched.should_embed(st, 25_000, 0.0) is False
    assert sched.should_embed(st, 32_000, 0.0) is True


def test_dynamic_batcher_flushes_at_16_or_20ms() -> None:
    now = {"ms": 1000}
    batcher = DynamicBatcher(max_batch_size=16, max_wait_ms=20, clock_ms=lambda: now["ms"])
    crop = np.zeros((16, 16, 3), dtype=np.uint8)

    for i in range(15):
        assert batcher.add(BatchItem(f"t{i}", "face", crop, 1000)) is None
    flushed = batcher.add(BatchItem("t15", "face", crop, 1000))
    assert flushed is not None and len(flushed) == 16

    batcher.add(BatchItem("t16", "reid", crop, 1000))
    assert batcher.flush_ready() == []
    now["ms"] = 1025
    assert len(batcher.flush_ready()) == 1


def test_gate_stage_sets_mf_and_embed_stage_updates_state() -> None:
    store = TrackStateStore()
    face_gate = GateChain([FakeOcclusionPredicate(occluded=True)])
    body_gate = GateChain([FakePassPredicate()], scorer=lambda _v: 0.85)
    gate_stage = GateStage(face_gate, body_gate, store)

    face_emb = FakeEmbedder()
    body_emb = FakeEmbedder()
    embed_stage = EmbedStage(
        TimedEmbedSchedule(),
        store,
        face_embedder=face_emb,
        body_embedder=body_emb,
    )

    ctx = PipelineContext(
        "e1",
        "cam-1",
        1000,
        frame=np.zeros((200, 200, 3), dtype=np.uint8),
        data={
            "tracked_boxes": [TrackedBox("cam-1-1", 10, 10, 100, 190, 0.9)],
            "face_boxes": [
                FaceDet(
                    x1=30,
                    y1=20,
                    x2=70,
                    y2=60,
                    score=0.9,
                    landmarks=[(40, 35), (60, 35), (50, 45), (42, 55), (58, 55)],
                    yaw=0.0,
                    pitch=0.0,
                    roll=0.0,
                )
            ],
        },
    )
    gate_stage.process(ctx)
    assert ctx.data["track_updates"][0]["mf"] is True

    embed_stage.process(ctx)
    st = store.get("cam-1-1")
    assert st is not None
    assert st.last_body_emb is not None
    assert body_emb.calls == 1
