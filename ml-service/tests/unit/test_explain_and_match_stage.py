"""Unit tests for ScoreExplanation and MatchStage."""

from __future__ import annotations

import numpy as np

from src.inference.matching.camera_stats import RedisCameraStats
from src.inference.matching.case_score import CaseScorer
from src.inference.matching.matcher import RawMatch
from src.inference.matching.pose_weights import PoseWeightTable
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stages.match import MatchStage
from src.workers.pipeline.track_state import CropRecord, TrackStateStore


class FakeMatcher:
    def match(self, modality: str, embedding: np.ndarray, top_k: int = 10) -> list[RawMatch]:
        del embedding, top_k
        if modality == "face":
            return [
                RawMatch(
                    reference_id="r1",
                    case_id="case-1",
                    modality="face",
                    score=0.82,
                    pose_bin="frontal",
                )
            ]
        return [
            RawMatch(
                reference_id="r2",
                case_id="case-1",
                modality="reid",
                score=0.74,
                pose_bin="frontal",
            )
        ]


class FakeRedisHash:
    def __init__(self) -> None:
        self.hashes: dict[str, dict[str, str]] = {}

    def hgetall(self, key: str) -> dict[str, str]:
        return dict(self.hashes.get(key, {}))

    def hset(self, key: str, *, mapping: dict[str, str]) -> int:
        self.hashes.setdefault(key, {}).update(mapping)
        return len(mapping)


def test_match_stage_produces_case_scores_and_explanation() -> None:
    store = TrackStateStore()
    st = store.get_or_create("cam-1", "cam-1-1", 1000)
    st.add_face_crop(
        CropRecord(np.zeros((16, 16, 3), dtype=np.uint8), 0.9, 1000, pose_bin="frontal")
    )
    st.add_body_crop(
        CropRecord(np.zeros((32, 16, 3), dtype=np.uint8), 0.85, 1000, pose_bin="frontal")
    )
    st.last_face_emb = np.ones(512, dtype=np.float32)
    st.last_body_emb = np.ones(512, dtype=np.float32)

    stats = RedisCameraStats(FakeRedisHash(), min_samples=200)
    stage = MatchStage(
        matcher=FakeMatcher(),
        case_scorer=CaseScorer(PoseWeightTable()),
        camera_stats=stats,
        track_store=store,
    )

    ctx = PipelineContext("e1", "cam-1", 1000, data={"embedded_tracks": ["cam-1-1"]})
    stage.process(ctx)
    results = ctx.data["match_results"]
    assert len(results) == 1
    expl = results[0]["explanation"]
    assert expl["face"]["raw"] == 0.82
    assert expl["face"]["poseBins"] == ["frontal", "frontal"]
    assert expl["face"]["warmingUp"] is True
    assert expl["reid"]["raw"] == 0.74
    assert expl["reid"]["warmingUp"] is True
