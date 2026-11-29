"""Calibrator ABC, ECE/Brier metrics, and Clopper-Pearson operating point selection."""

from __future__ import annotations

from abc import ABC, abstractmethod
from pathlib import Path

import joblib
import numpy as np
from pydantic import BaseModel
from scipy.stats import beta


class Calibrator(ABC):
    """Base contract for post-hoc probability calibrators."""

    method: str

    @abstractmethod
    def fit(self, probs: np.ndarray, y: np.ndarray) -> Calibrator:
        """Fit calibrator on uncalibrated probabilities and binary labels."""

    @abstractmethod
    def transform(self, probs: np.ndarray) -> np.ndarray:
        """Map raw probabilities to calibrated probabilities in [0, 1]."""

    def save(self, path: Path) -> Path:
        path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(self, path)
        return path

    @classmethod
    def load(cls, path: Path) -> Calibrator:
        obj = joblib.load(path)
        if not isinstance(obj, Calibrator):
            raise TypeError(f"Loaded object at {path} is not a Calibrator")
        return obj


def reliability_bins(
    probs: np.ndarray,
    y: np.ndarray,
    *,
    n_bins: int = 15,
) -> list[dict[str, float]]:
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    rows: list[dict[str, float]] = []
    for i in range(n_bins):
        lo, hi = float(bins[i]), float(bins[i + 1])
        mask = (probs >= lo) & (probs <= hi if i == n_bins - 1 else probs < hi)
        count = int(np.sum(mask))
        if count == 0:
            rows.append({"low": lo, "high": hi, "count": 0, "conf": 0.0, "acc": 0.0})
            continue
        rows.append(
            {
                "low": lo,
                "high": hi,
                "count": count,
                "conf": float(np.mean(probs[mask])),
                "acc": float(np.mean(y[mask])),
            }
        )
    return rows


def compute_ece(probs: np.ndarray, y: np.ndarray, *, n_bins: int = 15) -> float:
    n = len(y)
    if n == 0:
        return 0.0
    ece = 0.0
    for b in reliability_bins(probs, y, n_bins=n_bins):
        if b["count"] > 0:
            ece += (b["count"] / n) * abs(b["acc"] - b["conf"])
    return float(ece)


def compute_brier(probs: np.ndarray, y: np.ndarray) -> float:
    if len(y) == 0:
        return 0.0
    return float(np.mean((probs - y) ** 2))


def clopper_pearson_lower(k: int, n: int, alpha: float = 0.05) -> float:
    """One-sided Clopper-Pearson exact binomial lower bound at confidence 1 - alpha."""
    if n <= 0 or k <= 0:
        return 0.0
    if k > n:
        k = n
    return float(beta.ppf(alpha, k, n - k + 1))


class OperatingPoints(BaseModel):
    targetPrecision: float
    precisionLowerBound: float
    autoThreshold: float
    faceOnlyStrict: float
    coverageAtAuto: float
    calibrationN: int
    targetMet: bool


def _find_threshold(
    probs: np.ndarray,
    y: np.ndarray,
    *,
    target_lb: float,
    alpha: float,
) -> tuple[float, float, float, bool]:
    total_pos = int(np.sum(y == 1))
    candidates = sorted({float(p) for p in probs}, reverse=False)
    best_lb = 0.0

    for thresh in candidates:
        pred = probs >= thresh
        n_pred = int(np.sum(pred))
        if n_pred == 0:
            continue
        tp = int(np.sum(pred & (y == 1)))
        lb = clopper_pearson_lower(tp, n_pred, alpha=alpha)
        best_lb = max(best_lb, lb)
        if lb >= target_lb:
            coverage = float(tp / total_pos) if total_pos > 0 else 0.0
            return thresh, lb, coverage, True

    return 1.0, best_lb, 0.0, False


def select_operating_points(
    probs: np.ndarray,
    y: np.ndarray,
    has_face: np.ndarray | None = None,
    *,
    target_precision: float = 0.90,
    target_face_only: float = 0.95,
    alpha: float = 0.05,
) -> OperatingPoints:
    auto_t, auto_lb, coverage, met = _find_threshold(
        probs, y, target_lb=target_precision, alpha=alpha
    )

    if has_face is not None and np.any(has_face):
        face_t, _, _, face_met = _find_threshold(
            probs[has_face], y[has_face], target_lb=target_face_only, alpha=alpha
        )
        face_strict = face_t if face_met else max(auto_t, 0.99)
    else:
        face_strict = max(auto_t, 0.95)

    return OperatingPoints(
        targetPrecision=target_precision,
        precisionLowerBound=round(auto_lb, 4),
        autoThreshold=round(auto_t, 4),
        faceOnlyStrict=round(face_strict, 4),
        coverageAtAuto=round(coverage, 4),
        calibrationN=int(len(y)),
        targetMet=met,
    )


def choose_calibrator(n_samples: int) -> Calibrator:
    """Use Isotonic when calibration set > 1000 samples, otherwise Platt scaling."""
    from src.models.classical.fusion.isotonic import IsotonicCalibrator
    from src.models.classical.fusion.platt import PlattCalibrator

    return IsotonicCalibrator() if n_samples > 1000 else PlattCalibrator()
