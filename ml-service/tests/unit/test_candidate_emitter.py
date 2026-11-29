"""Unit tests for CandidateEmitter and EmitStage."""

from __future__ import annotations

import numpy as np
from pydantic import BaseModel

from src.inference.matching.emitter import CandidateEmitter
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stages.emit import EmitStage
from src.workers.pipeline.track_state import CropRecord, TrackStateStore


class _FakeRedis:
    def __init__(self) -> None:
        self.items: dict[str, tuple[int, bytes]] = {}

    def setex(self, key: str, ttl: int, value: bytes) -> None:
        self.items[key] = (ttl, value)


class _FakePublisher:
    def __init__(self) -> None:
        self.published: list[tuple[str, str, BaseModel]] = []

    def publish(
        self,
        topic: str,
        key: str,
        value: BaseModel,
        headers: dict[str, str] | None = None,
    ) -> None:
        del headers
        self.published.append((topic, key, value))

    def queue_length(self) -> int:
        return 0

    def flush(self, timeout: float = 5.0) -> int:
        del timeout
        return 0

    def close(self) -> None:
        pass


def test_candidate_emitter_stores_crops_30m_and_publishes_keyed_by_case() -> None:
    redis_fake = _FakeRedis()
    pub = _FakePublisher()
    store = TrackStateStore()
    st = store.get_or_create("cam-1", "cam-1-1", 1000)
    st.add_face_crop(CropRecord(np.zeros((32, 32, 3), dtype=np.uint8), 0.9, 1000))
    st.add_body_crop(CropRecord(np.zeros((64, 32, 3), dtype=np.uint8), 0.85, 1000))

    emitter = CandidateEmitter(redis_fake, pub)
    stage = EmitStage(emitter, store, model_version="fusion@1")

    ctx = PipelineContext(
        "e1",
        "cam-1",
        1000,
        frame=np.zeros((120, 160, 3), dtype=np.uint8),
        data={
            "corroborated_candidates": [
                {
                    "caseId": "case-42",
                    "trackId": "cam-1-1",
                    "scores": {"face": 0.9, "reid": 0.8, "temporal": 0.9, "camera": 0.85},
                    "probability": 0.91,
                    "band": "high",
                    "modalities": ["face", "reid"],
                    "explanation": {"face": {"raw": 0.9}},
                }
            ]
        },
    )
    stage.process(ctx)
    assert len(pub.published) == 1
    topic, key, evt = pub.published[0]
    assert topic == "matches.candidate" and key == "case-42"
    assert len(redis_fake.items) == 3  # face, body, ctx0
    for ttl, raw in redis_fake.items.values():
        assert ttl == 1800
        assert raw[:2] == b"\xff\xd8"
    assert len(evt.cropKeys) == 3
