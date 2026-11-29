"""Unit tests for TrailStore, TrailEvidenceScorer, MarginScorer, and ConflictDetector."""

from __future__ import annotations

from types import SimpleNamespace

import numpy as np
import pytest

from src.inference.matching.conflicts import ConflictDetector
from src.inference.matching.margin import MarginScorer
from src.inference.matching.trail_evidence import TrailEvidenceScorer
from src.infrastructure.trail_store import TrailStore


class _FakeVectorStore:
    def __init__(self) -> None:
        self.records: dict[tuple[str, str], dict] = {}
        self.deleted_refs: list[tuple[str, str]] = []
        self.deleted_cases: list[tuple[str, str]] = []

    def upsert(
        self,
        modality: str,
        reference_id: str,
        vector: list[float],
        metadata: dict,
        namespace: str = "active",
    ) -> str:
        vid = f"{reference_id}:{modality}"
        self.records[(namespace, vid)] = {
            "id": vid,
            "modality": modality,
            "reference_id": reference_id,
            "vector": vector,
            "metadata": metadata,
        }
        return vid

    def query(
        self,
        modality: str,
        vector: list[float],
        top_k: int = 10,
        namespace: str = "active",
        filter_dict: dict | None = None,
    ) -> list[dict]:
        hits: list[dict] = []
        for (ns, vid), rec in self.records.items():
            if ns != namespace or rec["modality"] != modality:
                continue
            meta = rec["metadata"]
            if filter_dict:
                matched = True
                for k, v in filter_dict.items():
                    expected = v.get("$eq") if isinstance(v, dict) else v
                    if meta.get(k) != expected:
                        matched = False
                        break
                if not matched:
                    continue
            hits.append(
                {
                    "id": vid,
                    "score": 1.0,
                    "values": rec["vector"],
                    "metadata": meta,
                }
            )
        return hits[:top_k]

    def delete_by_reference(self, reference_id: str, namespace: str = "active") -> None:
        self.deleted_refs.append((reference_id, namespace))
        to_del = [
            key
            for key, rec in self.records.items()
            if key[0] == namespace and rec["reference_id"] == reference_id
        ]
        for key in to_del:
            del self.records[key]

    def delete_by_case(self, case_id: str, namespace: str = "active") -> None:
        self.deleted_cases.append((case_id, namespace))
        to_del = [
            key
            for key, rec in self.records.items()
            if key[0] == namespace and rec["metadata"].get("caseId") == case_id
        ]
        for key in to_del:
            del self.records[key]


class _FakeContextCache:
    def __init__(self, cameras: dict | None = None, last_sighting: dict | None = None) -> None:
        self._cameras = cameras or {}
        self._last_sighting = last_sighting

    def get_camera(self, camera_id: str):
        cam = self._cameras.get(camera_id)
        return SimpleNamespace(**cam) if cam else None

    def get_last_sighting(self, case_id: str):
        return SimpleNamespace(**self._last_sighting) if self._last_sighting else None


def _unit_vec(idx: int, dim: int = 8) -> np.ndarray:
    v = np.zeros(dim, dtype=np.float32)
    v[idx] = 1.0
    return v


def test_trail_store_upsert_list_and_delete() -> None:
    vs = _FakeVectorStore()
    store = TrailStore(vs, embedding_dim=8)

    v_face = _unit_vec(0).tolist()
    v_reid = _unit_vec(1).tolist()

    vid1 = store.upsert(
        sighting_id="s-1",
        case_id="c-1",
        camera_id="cam-1",
        ts_ms=1_000_000,
        modality="face",
        vector=v_face,
        embedding_version="face-v1",
    )
    vid2 = store.upsert(
        sighting_id="s-1",
        case_id="c-1",
        camera_id="cam-1",
        ts_ms=1_000_000,
        modality="reid",
        vector=v_reid,
        embedding_version="reid-v1",
    )
    assert vid1 == "s-1:face"
    assert vid2 == "s-1:reid"

    face_records = store.list_case_vectors("c-1", "face")
    assert len(face_records) == 1
    assert face_records[0].sighting_id == "s-1"
    assert face_records[0].camera_id == "cam-1"

    store.delete_by_sighting("s-1")
    assert ("s-1", "trail") in vs.deleted_refs
    assert store.list_case_vectors("c-1", "face") == []

    store.upsert(
        sighting_id="s-2",
        case_id="c-1",
        camera_id="cam-2",
        ts_ms=2_000_000,
        modality="face",
        vector=v_face,
        embedding_version="face-v1",
    )
    store.delete_by_case("c-1")
    assert ("c-1", "trail") in vs.deleted_cases
    assert store.list_case_vectors("c-1", "face") == []


def test_trail_evidence_scorer_12h_clothing_window() -> None:
    vs = _FakeVectorStore()
    store = TrailStore(vs, embedding_dim=8)

    face_vec = _unit_vec(0)
    body_vec = _unit_vec(1)
    base_ts = 1_700_000_000_000

    store.upsert(
        sighting_id="s-prev",
        case_id="c-1",
        camera_id="cam-1",
        ts_ms=base_ts,
        modality="face",
        vector=face_vec.tolist(),
        embedding_version="face-v1",
    )
    store.upsert(
        sighting_id="s-prev",
        case_id="c-1",
        camera_id="cam-1",
        ts_ms=base_ts,
        modality="reid",
        vector=body_vec.tolist(),
        embedding_version="reid-v1",
    )

    scorer = TrailEvidenceScorer(store, clothing_window_hours=12.0)

    # Inside 12h window (2 hours later)
    inside = scorer.score_trail(
        case_id="c-1",
        camera_id="cam-2",
        now_ts_ms=base_ts + 2 * 3600 * 1000,
        face_emb=face_vec,
        body_emb=body_vec,
    )
    assert inside is not None
    assert inside.prevSightingId == "s-prev"
    assert inside.elapsedSec == 7200
    assert inside.bodyTrusted is True
    assert inside.faceSim == pytest.approx(1.0, abs=1e-5)
    assert inside.reidSim == pytest.approx(1.0, abs=1e-5)

    # Outside 12h window (15 hours later)
    outside = scorer.score_trail(
        case_id="c-1",
        camera_id="cam-2",
        now_ts_ms=base_ts + 15 * 3600 * 1000,
        face_emb=face_vec,
        body_emb=body_vec,
    )
    assert outside is not None
    assert outside.prevSightingId == "s-prev"
    assert outside.elapsedSec == 15 * 3600
    assert outside.bodyTrusted is False
    assert outside.faceSim == pytest.approx(1.0, abs=1e-5)
    assert outside.reidSim is None

    # No trail vectors for unknown case
    assert (
        scorer.score_trail(
            case_id="c-missing",
            camera_id="cam-2",
            now_ts_ms=base_ts,
            face_emb=face_vec,
            body_emb=body_vec,
        )
        is None
    )


def test_margin_scorer() -> None:
    scorer = MarginScorer()
    assert scorer.compute_margin({"c-1": 0.85, "c-2": 0.60, "c-3": 0.40}, "c-1") == pytest.approx(
        0.25
    )
    assert scorer.compute_margin({"c-1": 0.85}, "c-1") == pytest.approx(0.85)
    assert scorer.compute_margin({"c-2": 0.70}, "c-1") == 0.0


def test_conflict_detector() -> None:
    cameras = {
        "cam-1": {"lat": 12.9716, "lng": 77.5946, "offset_ms": 0},
        "cam-2": {"lat": 13.0716, "lng": 77.5946, "offset_ms": 0},  # ~11.1 km north
    }
    now_ms = 1_700_000_100_000
    last_sighting = {
        "camera_id": "cam-1",
        "ts_ms": now_ms - 10_000,  # 10s ago -> ~1110 m/s >> 3.0 m/s
    }
    ctx = _FakeContextCache(cameras=cameras, last_sighting=last_sighting)
    detector = ConflictDetector(context_cache=ctx, alert_threshold=0.45, max_speed_mps=3.0)

    conflicts = detector.detect(
        target_case_id="c-1",
        case_probabilities={"c-1": 0.82, "c-2": 0.50},
        camera_id="cam-2",
        now_ts_ms=now_ms,
    )
    assert "other_case_match" in conflicts
    assert "simultaneous_elsewhere" in conflicts

    no_conflicts = detector.detect(
        target_case_id="c-1",
        case_probabilities={"c-1": 0.82, "c-2": 0.20},
        camera_id="cam-1",
        now_ts_ms=now_ms,
    )
    assert no_conflicts == []
