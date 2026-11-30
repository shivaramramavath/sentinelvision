"""PSI and KS drift detection for per-camera score distributions."""

from __future__ import annotations

from typing import Protocol

import numpy as np
from pydantic import BaseModel

try:
    from scipy.stats import ks_2samp
except Exception:  # pragma: no cover - optional fallback
    ks_2samp = None


class DriftResult(BaseModel):
    camera_id: str
    modality: str
    psi: float
    ks: float
    ks_pvalue: float = 1.0
    window_hours: int
    alert: bool


class IDriftDetector(Protocol):
    def evaluate(
        self,
        baseline: np.ndarray,
        window: np.ndarray,
        *,
        camera_id: str = "",
        modality: str = "fusion",
        window_hours: int = 24,
    ) -> DriftResult: ...


def compute_psi(baseline: np.ndarray, window: np.ndarray, *, bins: int = 10) -> float:
    """Population Stability Index using quantile edges derived from baseline."""
    if baseline.size == 0 or window.size == 0:
        return 0.0

    quantiles = np.linspace(0.0, 1.0, bins + 1)
    edges = np.quantile(baseline, quantiles)
    edges[0] = -np.inf
    edges[-1] = np.inf
    # Deduplicate edges if baseline has repeated values
    edges = np.unique(edges)
    if edges.size < 2:
        return 0.0

    expected_counts, _ = np.histogram(baseline, bins=edges)
    actual_counts, _ = np.histogram(window, bins=edges)

    eps = 1e-6
    expected_pct = np.clip(expected_counts / max(1, baseline.size), eps, None)
    actual_pct = np.clip(actual_counts / max(1, window.size), eps, None)

    psi = float(np.sum((actual_pct - expected_pct) * np.log(actual_pct / expected_pct)))
    return round(max(0.0, psi), 6)


def compute_ks(baseline: np.ndarray, window: np.ndarray) -> tuple[float, float]:
    """Two-sample Kolmogorov-Smirnov statistic and p-value."""
    if baseline.size == 0 or window.size == 0:
        return 0.0, 1.0
    if ks_2samp is not None:
        res = ks_2samp(baseline, window)
        return round(float(res.statistic), 6), round(float(res.pvalue), 6)

    # Pure-NumPy ECDF fallback
    all_vals = np.sort(np.concatenate([baseline, window]))
    cdf_base = np.searchsorted(np.sort(baseline), all_vals, side="right") / baseline.size
    cdf_win = np.searchsorted(np.sort(window), all_vals, side="right") / window.size
    stat = float(np.max(np.abs(cdf_base - cdf_win)))
    return round(stat, 6), 0.0 if stat > 0.2 else 1.0


class PsiKsDriftDetector:
    """Concrete IDriftDetector using 10-bin PSI and two-sample KS."""

    def __init__(self, *, psi_threshold: float = 0.2, bins: int = 10) -> None:
        self._psi_threshold = psi_threshold
        self._bins = bins

    def evaluate(
        self,
        baseline: np.ndarray,
        window: np.ndarray,
        *,
        camera_id: str = "",
        modality: str = "fusion",
        window_hours: int = 24,
    ) -> DriftResult:
        base_arr = np.asarray(baseline, dtype=np.float64)
        win_arr = np.asarray(window, dtype=np.float64)
        psi = compute_psi(base_arr, win_arr, bins=self._bins)
        ks_stat, ks_pval = compute_ks(base_arr, win_arr)
        return DriftResult(
            camera_id=camera_id,
            modality=modality,
            psi=psi,
            ks=ks_stat,
            ks_pvalue=ks_pval,
            window_hours=window_hours,
            alert=psi > self._psi_threshold,
        )
