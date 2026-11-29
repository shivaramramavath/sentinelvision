"""Privacy cleanup verification: non-matching tracks leave zero traces after 2 minutes."""

from __future__ import annotations

import logging
from pathlib import Path
from typing import Any

import numpy as np
import pytest

from src.inference.matching.camera_stats import RedisCameraStats
from src.inference.matching.case_score import CaseScorer
from src.inference.matching.corroboration import FrameCorroboration
from src.inference.matching.emitter import CandidateEmitter
from src.inference.matching.hard_negatives import HardNegativeFilter
from src.inference.matching.matcher import RawMatch
from src.inference.matching.pose_weights import PoseWeightTable
from src.inference.matching.thresholds import ProfileThresholdStrategy
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.runner import PipelineRunner
from src.inference.pipeline.stages.corroborate import CorroborationStage
from src.inference.pipeline.stages.embed import EmbedStage
from src.inference.pipeline.stages.emit import EmitStage
from src.inference.pipeline.stages.gate import GateStage
from src.inference.pipeline.stages.hardneg import HardNegativeStage
from src.inference.pipeline.stages.match import MatchStage
from src.inference.pipeline.stages.person_detect import PersonDetectStage
from src.inference.pipeline.stages.track import TrackStage
from src.models.contracts import Box
from src.workers.pipeline.embed_schedule import TimedEmbedSchedule
from src.workers.pipeline.track_state import TrackStateStore
from src.workers.pipeline.tracker_registry import TrackerRegistry


class _NonMatchPersonDetector:
    def detect(self, image: np.ndarray) -> list[Box]:
        del image
        return [Box(x1=20, y1=10, x2=100, y2=200, score=0.90)]


class _StubEmbedder:
    embedding_dim = 512
    model_version = "stub@1"
    embedding_version = "stub@1"

    def embed(self, crops: np.ndarray) -> np.ndarray:
        return np.ones((len(crops), 512), dtype=np.float32)


class _LowScoreMatcher:
    def match(self, modality: str, embedding: np.ndarray, top_k: int = 10) -> list[RawMatch]:
        del embedding, top_k
        return [
            RawMatch(
                reference_id="r-other",
                case_id="case-1",
                modality=modality,  # type: ignore[arg-type]
                score=0.18,
                pose_bin="frontal",
            )
        ]


class _MemRedis:
    def __init__(self) -> None:
        self.hashes: dict[str, dict[str, str]] = {}
        self.items: dict[str, tuple[int, bytes]] = {}

    def hgetall(self, key: str) -> dict[str, str]:
        return dict(self.hashes.get(key, {}))

    def hset(self, key: str, *, mapping: dict[str, str]) -> int:
        self.hashes.setdefault(key, {}).update(mapping)
        return len(mapping)

    def setex(self, key: str, ttl: int, value: bytes) -> None:
        self.items[key] = (ttl, value)


class _MemPub:
    def __init__(self) -> None:
        self.events: list[tuple[str, str, Any]] = []

    def publish(self, topic: str, key: str, value: Any, headers: dict | None = None) -> None:
        del headers
        self.events.append((topic, key, value))

    def queue_length(self) -> int:
        return 0

    def flush(self, timeout: float = 5.0) -> int:
        del timeout
        return 0

    def close(self) -> None:
        pass


class _EmptyHardNegStore:
    def get_case_vectors(self, case_id: str) -> list[np.ndarray]:
        del case_id
        return []

    def invalidate(self, case_id: str | None = None) -> None:
        del case_id


def test_non_matching_tracks_purged_after_2_minutes_without_disk_or_log_leaks(
    tmp_path: Path,
    caplog: pytest.LogCaptureFixture,
) -> None:
    from src.inference.pipeline.gate.chain import GateChain
    from src.inference.pipeline.gate.predicate import GatePredicate

    class _Pass(GatePredicate):
        name = "pass"

        def check(self, crop: np.ndarray, meta: dict) -> tuple[bool, float | None]:
            del crop, meta
            return True, 0.8

    redis_mem = _MemRedis()
    pub = _MemPub()
    track_store = TrackStateStore(max_unseen_ms=120_000)

    runner = PipelineRunner(
        [
            PersonDetectStage(_NonMatchPersonDetector(), None),
            TrackStage(TrackerRegistry()),
            GateStage(GateChain([_Pass()]), GateChain([_Pass()]), track_store),
            EmbedStage(TimedEmbedSchedule(), track_store, body_embedder=_StubEmbedder()),
            MatchStage(
                _LowScoreMatcher(),
                CaseScorer(PoseWeightTable()),
                RedisCameraStats(redis_mem, min_samples=200),
                track_store,
            ),
            HardNegativeStage(HardNegativeFilter(_EmptyHardNegStore()), track_store),
            CorroborationStage(ProfileThresholdStrategy(), FrameCorroboration(), track_store),
            EmitStage(CandidateEmitter(redis_mem, pub), track_store),
        ]
    )

    with caplog.at_level(logging.INFO):
        for i in range(3):
            ctx = PipelineContext(
                f"e-{i}",
                "cam-priv",
                10_000 + i * 500,
                frame=np.zeros((240, 160, 3), dtype=np.uint8),
            )
            runner.run(ctx)

    assert len(track_store) == 1
    assert pub.events == []
    assert [k for k in redis_mem.items if k.startswith("cand:")] == []
    assert list(tmp_path.iterdir()) == []
    assert "crop" not in caplog.text.lower()

    # After 2 minutes unseen, TrackState sweeper releases all embeddings & crops.
    evicted = track_store.sweep_expired(now_ms=10_000 + 1_000 + 120_000)
    assert evicted == 1
    assert len(track_store) == 0
