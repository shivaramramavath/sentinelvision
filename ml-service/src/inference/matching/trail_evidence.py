"""TrailEvidenceScorer: compares track embeddings against latest accepted sighting vectors."""

from __future__ import annotations

import numpy as np

from src.core.types.events import TrailEvidence
from src.inference.matching.base_scorer import BaseScorer, ScoreResult
from src.inference.matching.context_cache import ContextCache
from src.infrastructure.trail_store import ITrailStore


def _cosine(a: np.ndarray, b: np.ndarray) -> float:
    va = np.asarray(a, dtype=np.float32).reshape(-1)
    vb = np.asarray(b, dtype=np.float32).reshape(-1)
    na = float(np.linalg.norm(va))
    nb = float(np.linalg.norm(vb))
    if na <= 1e-12 or nb <= 1e-12:
        return 0.0
    return float(np.clip(np.dot(va, vb) / (na * nb), -1.0, 1.0))


class TrailEvidenceScorer(BaseScorer):
    """Computes face (always) and Re-ID (within clothing window) similarity to prior sighting."""

    name = "trail_evidence_scorer"

    def __init__(
        self,
        trail_store: ITrailStore,
        *,
        context_cache: ContextCache | None = None,
        clothing_window_hours: float = 12.0,
    ) -> None:
        self._trail_store = trail_store
        self._ctx = context_cache
        self._clothing_window_sec = clothing_window_hours * 3600.0

    def score_trail(
        self,
        *,
        case_id: str,
        camera_id: str,
        now_ts_ms: int,
        face_emb: np.ndarray | None,
        body_emb: np.ndarray | None,
    ) -> TrailEvidence | None:
        face_records = self._trail_store.list_case_vectors(case_id, "face")
        reid_records = self._trail_store.list_case_vectors(case_id, "reid")
        all_records = face_records + reid_records
        if not all_records:
            return None

        # Pick the most recent sighting across modalities.
        all_records.sort(key=lambda r: r.ts_ms, reverse=True)
        latest = all_records[0]
        prev_id = latest.sighting_id

        offset_now = 0
        offset_prev = 0
        if self._ctx is not None:
            cam_now = self._ctx.get_camera(camera_id)
            cam_prev = self._ctx.get_camera(latest.camera_id)
            if cam_now is not None:
                offset_now = cam_now.offset_ms
            if cam_prev is not None:
                offset_prev = cam_prev.offset_ms

        elapsed_sec = max(
            0, int(round(((now_ts_ms - latest.ts_ms) + (offset_now - offset_prev)) / 1000.0))
        )
        body_trusted = elapsed_sec < self._clothing_window_sec

        face_sim: float | None = None
        if face_emb is not None:
            prev_face = next((r for r in face_records if r.sighting_id == prev_id), None)
            if prev_face is not None:
                face_sim = round(_cosine(face_emb, prev_face.vector), 4)

        reid_sim: float | None = None
        if body_trusted and body_emb is not None:
            prev_reid = next((r for r in reid_records if r.sighting_id == prev_id), None)
            if prev_reid is not None:
                reid_sim = round(_cosine(body_emb, prev_reid.vector), 4)

        return TrailEvidence(
            prevSightingId=prev_id,
            faceSim=face_sim,
            reidSim=reid_sim,
            elapsedSec=elapsed_sec,
            bodyTrusted=body_trusted,
        )

    def score(
        self,
        *,
        case_id: str,
        camera_id: str,
        now_ts_ms: int,
        face_emb: np.ndarray | None,
        body_emb: np.ndarray | None,
    ) -> ScoreResult:
        ev = self.score_trail(
            case_id=case_id,
            camera_id=camera_id,
            now_ts_ms=now_ts_ms,
            face_emb=face_emb,
            body_emb=body_emb,
        )
        if ev is None:
            return ScoreResult(score=0.0, explanation={"trail": None})
        best = max(
            ev.faceSim if ev.faceSim is not None else 0.0,
            ev.reidSim if (ev.bodyTrusted and ev.reidSim is not None) else 0.0,
        )
        return ScoreResult(score=best, explanation=ev.model_dump())
