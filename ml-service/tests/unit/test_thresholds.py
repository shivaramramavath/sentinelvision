"""Unit tests for ProfileThresholdStrategy band mapping."""

from __future__ import annotations

from src.inference.matching.thresholds import ProfileThresholdStrategy


def test_profile_threshold_strategy_uses_stricter_bands_for_reid_only() -> None:
    strat = ProfileThresholdStrategy()

    # p=0.50 is 'low' with face+reid, but 'below' for body-only (reidOnlyBands.low=0.60)
    assert strat.band(0.50, {"face", "reid"}, "cam-1") == "low"
    assert strat.band(0.50, {"reid"}, "cam-1") == "below"

    assert strat.band(0.86, {"face"}, "cam-1") == "high"
    assert strat.band(0.86, {"reid"}, "cam-1") == "medium"
    assert strat.band(0.93, {"reid"}, "cam-1") == "high"
