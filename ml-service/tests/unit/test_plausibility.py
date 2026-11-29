"""Unit & synthetic multi-camera walk tests for HardLogNormalPlausibility."""

from __future__ import annotations

import json

import pytest

from src.inference.matching.context_cache import ContextCache
from src.inference.matching.plausibility import (
    HardLogNormalPlausibility,
    PlausibilityInput,
    PlausibilityScorer,
)


class FakeContextRedis:
    def __init__(
        self,
        cameras: dict[str, dict] | None = None,
        topology: list[dict] | None = None,
    ) -> None:
        self._cams = {k: json.dumps(v) for k, v in (cameras or {}).items()}
        self._topo = json.dumps(topology) if topology is not None else None

    def hget(self, key: str, field: str) -> str | None:
        if key == "ctx:cameras":
            return self._cams.get(field)
        return None

    def get(self, key: str) -> str | None:
        if key == "ctx:topology":
            return self._topo
        return None


def _build_strategy(
    *,
    offset2_ms: int = 0,
    enabled: bool = True,
) -> HardLogNormalPlausibility:
    # 0.001 deg lat ~= 111.19 m; 0.01 deg lat ~= 1111.9 m
    redis_fake = FakeContextRedis(
        cameras={
            "cam-1": {"lat": 16.5000, "lng": 80.6000, "offsetMs": 0},
            "cam-2": {"lat": 16.5010, "lng": 80.6000, "offsetMs": offset2_ms},  # ~111 m
            "cam-far": {"lat": 16.5200, "lng": 80.6000, "offsetMs": 0},  # ~2224 m
        },
        topology=[
            {"from": "cam-1", "to": "cam-2", "minSec": 40, "maxSec": 180},
            {"from": "cam-1", "to": "cam-far", "minSec": 900, "maxSec": 3600},
        ],
    )
    return HardLogNormalPlausibility(ContextCache(redis_fake), enabled=enabled)


def test_impossible_distant_and_short_jumps_score_zero() -> None:
    plaus = _build_strategy()

    # 5-second jump across ~2.2 km -> 0.0
    s_far, r_far = plaus.score(
        PlausibilityInput(prev_camera="cam-1", prev_ts=1_000_000, cam="cam-far", ts=1_005_000)
    )
    assert s_far == 0.0 and r_far == "impossible_transition"

    # 5-second short jump across ~111 m (< 111 / 3.0 = 37 s) -> 0.0
    s_short, r_short = plaus.score(
        PlausibilityInput(prev_camera="cam-1", prev_ts=1_000_000, cam="cam-2", ts=1_005_000)
    )
    assert s_short == 0.0 and r_short == "impossible_transition"


def test_normal_walk_scores_high_and_wrong_clock_offset_degrades_score() -> None:
    # ~111 m in 80 s (expected at 1.4 m/s ~= 79.4 s)
    good_plaus = _build_strategy(offset2_ms=0)
    s_good, r_good = good_plaus.score(
        PlausibilityInput(prev_camera="cam-1", prev_ts=1_000_000, cam="cam-2", ts=1_080_000)
    )
    assert r_good == "plausible_walk"
    assert s_good > 0.95

    # Wrong clock offset (-60 s) shrinks corrected elapsed time to 20 s -> fails hard bound (0.0)
    bad_offset_plaus = _build_strategy(offset2_ms=-60_000)
    s_bad, _ = bad_offset_plaus.score(
        PlausibilityInput(prev_camera="cam-1", prev_ts=1_000_000, cam="cam-2", ts=1_080_000)
    )
    assert s_bad < s_good


def test_long_gap_9_hours_is_neutral_and_missing_context_degrades_gracefully() -> None:
    plaus = _build_strategy()

    # 9 hours later (32,400 s > 180 * 3) -> neutral 0.5, not implausible
    s_gap, r_gap = plaus.score(
        PlausibilityInput(
            prev_camera="cam-1",
            prev_ts=1_000_000,
            cam="cam-2",
            ts=1_000_000 + 9 * 3600 * 1000,
        )
    )
    assert s_gap == pytest.approx(0.5, abs=1e-6)
    assert r_gap == "long_gap_neutral"

    # Missing camera context -> graceful 0.5 with missing_context
    scorer = PlausibilityScorer(plaus)
    res = scorer.score(PlausibilityInput(cam="cam-unknown", ts=1_000_000))
    assert res.score == pytest.approx(0.5, abs=1e-6)
    assert res.explanation["reason"] == "missing_context"


def test_reporter_prior_and_multicamera_walk_sequence() -> None:
    plaus = _build_strategy()

    # Reporter point ~111 m from cam-1, seen 80s later -> soft prior > 0.9
    s_rep, r_rep = plaus.score(
        PlausibilityInput(
            cam="cam-1",
            ts=1_080_000,
            reporter_point=(16.5010, 80.6000),
            reporter_ts=1_000_000,
        )
    )
    assert r_rep == "reporter_prior" and s_rep > 0.9

    # Walk sequence cam-1 -> cam-2 -> cam-far (with realistic walking intervals)
    steps = [
        PlausibilityInput(prev_camera="cam-1", prev_ts=0, cam="cam-2", ts=80_000),
        PlausibilityInput(prev_camera="cam-2", prev_ts=80_000, cam="cam-far", ts=1_600_000),
    ]
    scores = [plaus.score(step)[0] for step in steps]
    assert all(s > 0.8 for s in scores)
