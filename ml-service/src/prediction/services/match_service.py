"""In-memory watchlist matching service (detect, gate, embed, query; zero persistence)."""

from __future__ import annotations

import logging
from collections import defaultdict
from typing import Any

import cv2
import numpy as np
from pydantic import BaseModel

from src.core.exceptions.errors import MLServiceError
from src.models.registry.model_registry import ModelRegistry

logger = logging.getLogger(__name__)


class CaseMatch(BaseModel):
    caseId: str
    band: str
    modalities: list[str]
    probability: float
    matchedReferenceIds: list[str] = []


class MatchResponse(BaseModel):
    results: list[CaseMatch]
    explanation: str = ""


def _score_to_band(score: float) -> str | None:
    if score >= 0.85:
        return "high"
    if score >= 0.65:
        return "medium"
    if score >= 0.45:
        return "low"
    return None


class MatchService:
    """Queries active watchlist vectors in memory without persisting uploads."""

    def __init__(self, registry: ModelRegistry, vector_store: Any) -> None:
        self._registry = registry
        self._store = vector_store

    def match_images(self, raw_images: list[bytes]) -> MatchResponse:
        if not raw_images:
            raise MLServiceError(
                "VALIDATION_FAILED",
                "At least one image is required.",
                status_code=400,
            )
        if len(raw_images) > 5:
            raise MLServiceError(
                "VALIDATION_FAILED",
                "At most 5 images are allowed per search.",
                status_code=400,
            )

        per_case_image_scores: dict[str, list[float]] = defaultdict(list)
        per_case_modalities: dict[str, set[str]] = defaultdict(set)
        per_case_refs: dict[str, set[str]] = defaultdict(set)

        for raw in raw_images:
            arr = np.frombuffer(raw, dtype=np.uint8)
            img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            if img is None:
                raise MLServiceError(
                    "INVALID_IMAGE",
                    "Could not decode uploaded search image.",
                    status_code=400,
                )

            case_scores_this_img: dict[str, float] = {}
            face_crop = self._detect_face_crop(img)

            if face_crop is not None:
                face_emb = self._embed("face_embedder", face_crop)
                if face_emb is not None:
                    hits = self._store.query(
                        modality="face",
                        vector=face_emb,
                        top_k=10,
                        namespace="active",
                    )
                    for hit in hits:
                        meta = self._hit_meta(hit)
                        cid = str(meta.get("caseId") or "")
                        if not cid:
                            continue
                        score = float(self._hit_score(hit))
                        case_scores_this_img[cid] = max(
                            case_scores_this_img.get(cid, 0.0), score
                        )
                        per_case_modalities[cid].add("face")
                        ref_id = str(meta.get("referenceId") or "")
                        if ref_id:
                            per_case_refs[cid].add(ref_id)

            body_emb = self._embed("body_embedder", img)
            if body_emb is not None:
                hits = self._store.query(
                    modality="reid",
                    vector=body_emb,
                    top_k=10,
                    namespace="active",
                )
                for hit in hits:
                    meta = self._hit_meta(hit)
                    cid = str(meta.get("caseId") or "")
                    if not cid:
                        continue
                    score = float(self._hit_score(hit))
                    case_scores_this_img[cid] = max(
                        case_scores_this_img.get(cid, 0.0), score
                    )
                    per_case_modalities[cid].add("reid")
                    ref_id = str(meta.get("referenceId") or "")
                    if ref_id:
                        per_case_refs[cid].add(ref_id)

            for cid, sc in case_scores_this_img.items():
                per_case_image_scores[cid].append(sc)

        results: list[CaseMatch] = []
        for cid, scores in per_case_image_scores.items():
            avg_prob = round(sum(scores) / len(raw_images), 4)
            band = _score_to_band(avg_prob)
            if band is None:
                continue
            results.append(
                CaseMatch(
                    caseId=cid,
                    band=band,
                    modalities=sorted(per_case_modalities[cid]),
                    probability=min(1.0, max(0.0, avg_prob)),
                    matchedReferenceIds=sorted(per_case_refs[cid]),
                )
            )

        results.sort(key=lambda r: r.probability, reverse=True)
        explanation = (
            "Averaged per-case scores across uploaded angles (max over modalities)."
            if len(raw_images) > 1
            else "Single-image watchlist match (max over modalities)."
        )
        logger.info(
            "Watchlist match completed: images=%d results=%d",
            len(raw_images),
            len(results),
        )
        return MatchResponse(results=results, explanation=explanation)

    def _detect_face_crop(self, img: np.ndarray) -> np.ndarray | None:
        try:
            det = self._registry.get("face_detector")
            faces = det.detect(img)
        except Exception:
            return None
        if not faces:
            return None
        best = max(faces, key=lambda d: d.score)
        h, w = img.shape[:2]
        x1, y1 = max(0, int(best.x1)), max(0, int(best.y1))
        x2, y2 = min(w, int(best.x2)), min(h, int(best.y2))
        if x2 <= x1 or y2 <= y1:
            return None
        return img[y1:y2, x1:x2]

    def _embed(self, model_name: str, crop: np.ndarray) -> list[float] | None:
        try:
            embedder = self._registry.get(model_name)
            vec = embedder.embed(np.expand_dims(crop, axis=0))[0]
            return vec.tolist()
        except Exception:
            return None

    def _hit_meta(self, hit: Any) -> dict[str, Any]:
        if isinstance(hit, dict):
            return dict(hit.get("metadata") or {})
        return dict(getattr(hit, "metadata", None) or {})

    def _hit_score(self, hit: Any) -> float:
        if isinstance(hit, dict):
            return float(hit.get("score") or 0.0)
        return float(getattr(hit, "score", 0.0) or 0.0)
