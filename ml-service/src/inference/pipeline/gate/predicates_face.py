"""Face quality gate predicates (blur, size, yaw, occlusion, detector score)."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np

from src.inference.pipeline.gate.config import FaceGateConfig
from src.inference.pipeline.gate.predicate import GatePredicate


def _to_gray(crop: np.ndarray) -> np.ndarray:
    if crop.ndim == 2:
        return crop
    return cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)


class FaceBlurPredicate(GatePredicate):
    """Rejects motion-blurred or out-of-focus faces using Laplacian variance."""

    name = "blur"

    def __init__(self, cfg: FaceGateConfig) -> None:
        self._min_var = cfg.min_laplacian_var

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        gray = _to_gray(crop)
        var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        return var >= self._min_var, var


class FaceSizePredicate(GatePredicate):
    """Rejects face crops whose short side is below min_side_px."""

    name = "size"

    def __init__(self, cfg: FaceGateConfig) -> None:
        self._min_side = cfg.min_side_px

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        h, w = crop.shape[:2]
        short_side = float(min(h, w))
        return short_side >= self._min_side, short_side


class FaceYawPredicate(GatePredicate):
    """Rejects extreme profile faces where |yaw| exceeds max_abs_yaw_deg."""

    name = "yaw"

    def __init__(self, cfg: FaceGateConfig) -> None:
        self._max_yaw = cfg.max_abs_yaw_deg

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        abs_yaw = abs(float(meta.get("yaw", 0.0)))
        return abs_yaw <= self._max_yaw, abs_yaw


class FaceOcclusionPredicate(GatePredicate):
    """Detects likely face occlusion (mask, sunglasses, hand).

    Method:
    1. If ``meta['occlusion_score']`` is provided by an upstream attribute head, use it directly.
    2. Otherwise split the grayscale face crop into upper-face (20%-50% height, eye/sunglasses band)
       and lower-face (50%-85% height, mouth/mask band). Compute normalized Sobel gradient energy
       in each band and take ``min(upper_energy, lower_energy) / 25.0`` clamped to [0, 1].
       Solid masks, dark sunglasses, or hands flatten local gradients in one of the bands.
    """

    name = "occlusion"

    def __init__(self, cfg: FaceGateConfig) -> None:
        self._min_score = cfg.min_occlusion_score

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        if "occlusion_score" in meta:
            score = float(meta["occlusion_score"])
            return score >= self._min_score, score

        gray = _to_gray(crop)
        h, w = gray.shape[:2]
        if h < 16 or w < 16:
            return False, 0.0

        upper = gray[int(h * 0.20) : int(h * 0.50), int(w * 0.15) : int(w * 0.85)]
        lower = gray[int(h * 0.50) : int(h * 0.85), int(w * 0.15) : int(w * 0.85)]

        def _grad_energy(patch: np.ndarray) -> float:
            if patch.size == 0:
                return 0.0
            gx = cv2.Sobel(patch, cv2.CV_64F, 1, 0, ksize=3)
            gy = cv2.Sobel(patch, cv2.CV_64F, 0, 1, ksize=3)
            return float(np.mean(np.sqrt(gx * gx + gy * gy)))

        min_band = min(_grad_energy(upper), _grad_energy(lower))
        score = min(1.0, min_band / 25.0)
        return score >= self._min_score, score


class FaceScorePredicate(GatePredicate):
    """Rejects low-confidence face detections below min_det_score."""

    name = "det_score"

    def __init__(self, cfg: FaceGateConfig) -> None:
        self._min_score = cfg.min_det_score

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        score = float(meta.get("score", 1.0))
        return score >= self._min_score, score
