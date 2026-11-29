"""Documented 0-1 quality scoring and default GateChain builders."""

from __future__ import annotations

from src.inference.pipeline.gate.chain import GateChain
from src.inference.pipeline.gate.config import BodyGateConfig, FaceGateConfig, GateConfig
from src.inference.pipeline.gate.predicates_body import (
    BodyBlurPredicate,
    BodyHeightPredicate,
    BodyKeypointsPredicate,
    BodyOcclusionPredicate,
    BodyScorePredicate,
)
from src.inference.pipeline.gate.predicates_face import (
    FaceBlurPredicate,
    FaceOcclusionPredicate,
    FaceScorePredicate,
    FaceSizePredicate,
    FaceYawPredicate,
)


def score_face_quality(values: dict[str, float], cfg: FaceGateConfig) -> float:
    """Weighted 0-1 face quality: 0.35*blur + 0.25*size + 0.20*frontal + 0.20*score."""
    blur_term = min(1.0, values.get("blur", 0.0) / max(1.0, 2.0 * cfg.min_laplacian_var))
    size_term = min(1.0, values.get("size", 0.0) / max(1.0, float(cfg.preferred_side_px)))
    yaw_term = max(0.0, 1.0 - values.get("yaw", 0.0) / max(1.0, cfg.max_abs_yaw_deg))
    score_term = min(1.0, max(0.0, values.get("det_score", 0.0)))
    return 0.35 * blur_term + 0.25 * size_term + 0.20 * yaw_term + 0.20 * score_term


def score_body_quality(values: dict[str, float], cfg: BodyGateConfig) -> float:
    """Weighted 0-1 body quality: 0.30*height + 0.30*blur + 0.20*keypoints + 0.20*score."""
    height_term = min(1.0, values.get("height", 0.0) / max(1.0, 2.0 * cfg.min_height_px))
    blur_term = min(1.0, values.get("blur", 0.0) / max(1.0, 2.0 * cfg.min_laplacian_var))
    kp_term = min(1.0, max(0.0, values.get("keypoints", 0.0)))
    score_term = min(1.0, max(0.0, values.get("person_score", 0.0)))
    return 0.30 * height_term + 0.30 * blur_term + 0.20 * kp_term + 0.20 * score_term


def build_face_gate(cfg: GateConfig) -> GateChain:
    return GateChain(
        predicates=[
            FaceBlurPredicate(cfg.face),
            FaceSizePredicate(cfg.face),
            FaceYawPredicate(cfg.face),
            FaceOcclusionPredicate(cfg.face),
            FaceScorePredicate(cfg.face),
        ],
        scorer=lambda vals: score_face_quality(vals, cfg.face),
    )


def build_body_gate(cfg: GateConfig) -> GateChain:
    return GateChain(
        predicates=[
            BodyHeightPredicate(cfg.body),
            BodyKeypointsPredicate(cfg.body),
            BodyBlurPredicate(cfg.body),
            BodyOcclusionPredicate(cfg.body),
            BodyScorePredicate(cfg.body),
        ],
        scorer=lambda vals: score_body_quality(vals, cfg.body),
    )
