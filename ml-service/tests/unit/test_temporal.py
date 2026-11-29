"""Hand-computed unit tests for TemporalScorer and temporal_score."""

from __future__ import annotations

import pytest

from src.inference.matching.temporal import TemporalScorer, temporal_score


def test_temporal_score_hand_computed_consistent_vs_lucky_spike() -> None:
    assert temporal_score([]) == 0.0

    # Consistent hits: [0.8, 0.8, 0.8] -> rho_hit = 1.0, var = 0.0 -> 1.0
    assert temporal_score([0.8, 0.8, 0.8], kappa_low=0.45, v0=0.05) == pytest.approx(1.0, abs=1e-9)

    # One lucky spike among misses: [0.1, 0.1, 0.1, 0.9]
    # rho_hit = 0.25, mean = 0.3, var = (3*0.04 + 0.36)/4 = 0.12 >= v0(0.05) -> 0.0
    assert temporal_score([0.1, 0.1, 0.1, 0.9], kappa_low=0.45, v0=0.05) == pytest.approx(
        0.0, abs=1e-9
    )

    # Partial variance: [0.6, 0.8] -> rho_hit = 1.0, var = 0.01, v0 = 0.05 -> 1 * (1 - 0.2) = 0.8
    scorer = TemporalScorer(kappa_low=0.45, v0=0.05)
    res = scorer.score([0.6, 0.8])
    assert res.score == pytest.approx(0.8, abs=1e-9)
    assert res.explanation["frameCount"] == 2
