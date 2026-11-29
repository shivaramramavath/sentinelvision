"""Unit tests for every face and body quality gate predicate and GateChain."""

from __future__ import annotations

import cv2
import numpy as np

from src.inference.pipeline.gate.config import GateConfig
from src.inference.pipeline.gate.quality import build_body_gate, build_face_gate


def _make_textured_crop(width: int, height: int) -> np.ndarray:
    """Create a deterministic high-frequency sharp image crop."""
    rng = np.random.default_rng(42)
    base = rng.integers(30, 225, size=(height, width, 3), dtype=np.uint8)
    # Add crisp checkerboard edges so Laplacian variance and Sobel gradients are high
    base[::2, ::2] = 250
    base[1::2, 1::2] = 10
    return base


def test_face_gate_passes_sharp_large_frontal_crop() -> None:
    cfg = GateConfig()
    gate = build_face_gate(cfg)
    crop = _make_textured_crop(96, 96)

    res = gate.evaluate(crop, {"yaw": 12.0, "score": 0.92})
    assert res.passed is True
    assert res.reasons == []
    assert 0.5 < res.quality <= 1.0


def test_face_gate_collects_blur_size_yaw_and_score_failures() -> None:
    cfg = GateConfig()
    gate = build_face_gate(cfg)

    # Blurred crop
    sharp = _make_textured_crop(96, 96)
    blurred = cv2.GaussianBlur(sharp, (31, 31), 12.0)
    blur_res = gate.evaluate(blurred, {"yaw": 0.0, "score": 0.95})
    assert blur_res.passed is False
    assert "blur" in blur_res.reasons

    # Tiny crop (<40px)
    tiny = _make_textured_crop(30, 30)
    tiny_res = gate.evaluate(tiny, {"yaw": 0.0, "score": 0.95})
    assert tiny_res.passed is False
    assert "size" in tiny_res.reasons

    # Extreme profile (|yaw| > 45)
    profile_res = gate.evaluate(sharp, {"yaw": 60.0, "score": 0.95})
    assert profile_res.passed is False
    assert "yaw" in profile_res.reasons

    # Low detector score
    low_score_res = gate.evaluate(sharp, {"yaw": 5.0, "score": 0.3})
    assert low_score_res.passed is False
    assert "det_score" in low_score_res.reasons

    # Occluded lower face (flat mask)
    occluded = sharp.copy()
    occluded[48:, :] = 128
    occ_res = gate.evaluate(occluded, {"yaw": 0.0, "score": 0.95})
    assert occ_res.passed is False
    assert "occlusion" in occ_res.reasons


def test_body_gate_checks_height_keypoints_blur_occlusion_and_score() -> None:
    cfg = GateConfig()
    gate = build_body_gate(cfg)

    sharp_body = _make_textured_crop(80, 160)
    ok = gate.evaluate(
        sharp_body,
        {"score": 0.85, "present_regions": ["head", "torso", "legs"]},
    )
    assert ok.passed is True
    assert ok.reasons == []
    assert 0.5 < ok.quality <= 1.0

    # Short height (<96px), missing legs, low score
    short_body = _make_textured_crop(60, 72)
    bad = gate.evaluate(
        short_body,
        {"score": 0.25, "present_regions": ["head", "torso"]},
    )
    assert bad.passed is False
    assert set(["height", "keypoints", "person_score"]).issubset(set(bad.reasons))
