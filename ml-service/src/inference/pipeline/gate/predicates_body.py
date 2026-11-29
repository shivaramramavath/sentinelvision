"""Body quality gate predicates (height, keypoints, blur, occlusion, person score)."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np

from src.inference.pipeline.gate.config import BodyGateConfig
from src.inference.pipeline.gate.predicate import GatePredicate


def _to_gray(crop: np.ndarray) -> np.ndarray:
    if crop.ndim == 2:
        return crop
    return cv2.cvtColor(crop, cv2.COLOR_BGR2GRAY)


class BodyHeightPredicate(GatePredicate):
    """Rejects person crops shorter than min_height_px."""

    name = "height"

    def __init__(self, cfg: BodyGateConfig) -> None:
        self._min_height = cfg.min_height_px

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        height = float(crop.shape[0])
        return height >= self._min_height, height


class BodyKeypointsPredicate(GatePredicate):
    """Checks completeness of required anatomical regions (head, torso, legs)."""

    name = "keypoints"

    def __init__(self, cfg: BodyGateConfig) -> None:
        self._required = list(cfg.require_keypoints)

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        if not self._required:
            return True, 1.0

        present = meta.get("present_regions")
        if present is not None:
            present_set = set(present)
            hits = sum(1 for r in self._required if r in present_set)
            ratio = hits / len(self._required)
            return hits == len(self._required), float(ratio)

        # Fallback when pose model was not run: verify top/mid/bottom thirds have texture
        gray = _to_gray(crop)
        h = gray.shape[0]
        if h < 12:
            return False, 0.0
        thirds = [gray[: h // 3], gray[h // 3 : (2 * h) // 3], gray[(2 * h) // 3 :]]
        active = sum(1 for band in thirds if float(np.std(band)) > 5.0)
        ratio = active / 3.0
        return active == 3, float(ratio)


class BodyBlurPredicate(GatePredicate):
    """Rejects blurred body crops using Laplacian variance."""

    name = "blur"

    def __init__(self, cfg: BodyGateConfig) -> None:
        self._min_var = cfg.min_laplacian_var

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        gray = _to_gray(crop)
        var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        return var >= self._min_var, var


class BodyOcclusionPredicate(GatePredicate):
    """Checks body visibility via vertical gradient energy across torso & lower body."""

    name = "occlusion"

    def __init__(self, cfg: BodyGateConfig) -> None:
        self._min_score = cfg.min_occlusion_score

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        if "occlusion_score" in meta:
            score = float(meta["occlusion_score"])
            return score >= self._min_score, score

        gray = _to_gray(crop)
        h, w = gray.shape[:2]
        if h < 24 or w < 12:
            return False, 0.0
        gx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
        gy = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
        energy = float(np.mean(np.sqrt(gx * gx + gy * gy)))
        score = min(1.0, energy / 25.0)
        return score >= self._min_score, score


class BodyScorePredicate(GatePredicate):
    """Rejects low-confidence person detections below min_person_score."""

    name = "person_score"

    def __init__(self, cfg: BodyGateConfig) -> None:
        self._min_score = cfg.min_person_score

    def check(self, crop: np.ndarray, meta: dict[str, Any]) -> tuple[bool, float | None]:
        score = float(meta.get("score", 1.0))
        return score >= self._min_score, score
