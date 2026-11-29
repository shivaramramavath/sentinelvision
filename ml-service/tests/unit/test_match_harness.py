"""Unit tests for offline matcher + per-camera normalisation harness."""

from __future__ import annotations

import numpy as np

from scripts.match_harness import HarnessSample, run_harness
from src.inference.matching.camera_stats import RedisCameraStats
from src.inference.matching.case_score import CaseScorer
from src.inference.matching.matcher import RawMatch
from src.inference.matching.pose_weights import PoseWeightTable


class _BiasedCameraMatcher:
    def match(self, modality: str, embedding: np.ndarray, top_k: int = 10) -> list[RawMatch]:
        del modality, top_k
        # Encode camera bias in embedding[0] and true match signal in embedding[1].
        bias = float(embedding[0])
        is_match = float(embedding[1]) > 0.5
        return [
            RawMatch(
                reference_id="r-enr",
                case_id="case-enrolled",
                modality="face",
                score=min(0.99, bias + (0.45 if is_match else 0.02)),
                pose_bin="frontal",
            ),
            RawMatch(
                reference_id="r-other",
                case_id="case-other",
                modality="face",
                score=min(0.95, bias + 0.01),
                pose_bin="frontal",
            ),
        ]


class _MemRedisHash:
    def __init__(self) -> None:
        self.hashes: dict[str, dict[str, str]] = {}

    def hgetall(self, key: str) -> dict[str, str]:
        return dict(self.hashes.get(key, {}))

    def hset(self, key: str, *, mapping: dict[str, str]) -> int:
        self.hashes.setdefault(key, {}).update(mapping)
        return len(mapping)


def test_harness_narrows_per_camera_gap_and_separates_enrolled() -> None:
    rng = np.random.default_rng(7)
    samples: list[HarnessSample] = []
    for cam_id, base_bias in (("cam-a", 0.25), ("cam-b", 0.48)):
        for i in range(210):
            emb = np.zeros(8, dtype=np.float32)
            emb[0] = float(base_bias + rng.normal(0.0, 0.03))
            emb[1] = 1.0 if i < 10 else 0.0
            present = {"case-enrolled"} if i < 10 else set()
            samples.append(HarnessSample(cam_id, "face", emb, "frontal", present))

    report = run_harness(
        samples,
        matcher=_BiasedCameraMatcher(),
        case_scorer=CaseScorer(PoseWeightTable()),
        camera_stats=RedisCameraStats(_MemRedisHash(), min_samples=200),
    )
    assert report["gapNarrowed"] is True
    assert report["normCrossCameraGap"] < report["rawCrossCameraGap"]
    assert report["enrolledMean"] > report["nonEnrolledMean"]
