"""Unit tests for Isotonic/Platt calibrators, ECE, Brier, and Clopper-Pearson thresholds."""

from __future__ import annotations

import numpy as np

from src.models.classical.fusion.calibrator import (
    choose_calibrator,
    clopper_pearson_lower,
    compute_brier,
    compute_ece,
    select_operating_points,
)
from src.models.classical.fusion.isotonic import IsotonicCalibrator
from src.models.classical.fusion.platt import PlattCalibrator


def test_choose_calibrator_by_sample_count() -> None:
    assert isinstance(choose_calibrator(1000), PlattCalibrator)
    assert isinstance(choose_calibrator(1001), IsotonicCalibrator)


def test_platt_and_isotonic_calibrate_and_compute_ece_brier() -> None:
    rng = np.random.default_rng(7)
    y = np.array([0] * 150 + [1] * 150, dtype=np.int64)
    raw = np.concatenate([rng.uniform(0.1, 0.45, 150), rng.uniform(0.55, 0.95, 150)])

    platt = PlattCalibrator().fit(raw, y)
    p_cal = platt.transform(raw)
    assert 0.0 <= compute_ece(p_cal, y, n_bins=15) <= 0.2
    assert 0.0 <= compute_brier(p_cal, y) <= 0.25

    iso = IsotonicCalibrator().fit(raw, y)
    i_cal = iso.transform(raw)
    assert i_cal.min() >= 0.0 and i_cal.max() <= 1.0


def test_clopper_pearson_and_unmet_target_flag() -> None:
    # 50/50 successes -> lower bound > 0.92 at 95% confidence
    assert clopper_pearson_lower(50, 50, alpha=0.05) > 0.92

    # Perfect separation with enough positives meets 0.90 lower bound
    y_ok = np.array([0] * 100 + [1] * 60)
    p_ok = np.concatenate([np.linspace(0.05, 0.40, 100), np.linspace(0.70, 0.98, 60)])
    op_ok = select_operating_points(p_ok, y_ok, target_precision=0.90)
    assert op_ok.targetMet is True
    assert op_ok.precisionLowerBound >= 0.90
    assert op_ok.coverageAtAuto > 0.5

    # Too few samples (5 positives) cannot reach 0.90 lower bound -> targetMet=False
    y_small = np.array([0] * 10 + [1] * 5)
    p_small = np.concatenate([np.full(10, 0.2), np.full(5, 0.9)])
    op_fail = select_operating_points(p_small, y_small, target_precision=0.90)
    assert op_fail.targetMet is False
