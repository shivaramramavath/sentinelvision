"""Unit tests for AdaptiveSamplingPolicy and MotionGate."""

from __future__ import annotations

import numpy as np

from src.workers.sampler.motion_gate import MotionGate
from src.workers.sampler.sampling_policy import AdaptiveSamplingPolicy


def test_adaptive_sampling_policy_bounds_and_backpressure() -> None:
    policy = AdaptiveSamplingPolicy(
        min_fps=2.0,
        max_fps=8.0,
        motion_threshold=12.0,
        motion_saturation=36.0,
        backlog_soft_limit=20,
        backlog_hard_limit=100,
        cpu_ratio_provider=lambda: 0.2,
    )

    assert policy.target_fps("cam-1", motion=0.0, backlog=0) == 2.0
    assert policy.target_fps("cam-1", motion=12.0, backlog=0) == 2.0
    assert policy.target_fps("cam-1", motion=40.0, backlog=0) == 8.0
    mid = policy.target_fps("cam-1", motion=24.0, backlog=0)
    assert 2.0 < mid < 8.0

    # Backlog reduces fps; hard limit clamps to min_fps.
    pressured = policy.target_fps("cam-1", motion=40.0, backlog=60)
    assert 2.0 < pressured < 8.0
    assert policy.target_fps("cam-1", motion=40.0, backlog=100) == 2.0


def test_motion_gate_skips_static_scene_and_keeps_motion_and_keepalive() -> None:
    now = {"t": 0.0}
    gate = MotionGate(threshold=12.0, keepalive_seconds=5.0, clock=lambda: now["t"])

    static_a = np.full((128, 128, 3), 50, dtype=np.uint8)
    static_b = np.full((128, 128, 3), 52, dtype=np.uint8)
    moved = np.full((128, 128, 3), 120, dtype=np.uint8)

    d0 = gate.evaluate(static_a)
    assert d0.keep is True and d0.reason == "initial"

    now["t"] = 1.0
    d1 = gate.evaluate(static_b)
    assert d1.keep is False and d1.reason == "static" and d1.motion < 12.0

    # Keepalive fires after 5s even on static scene.
    now["t"] = 6.5
    d2 = gate.evaluate(static_b)
    assert d2.keep is True and d2.reason == "keepalive"

    # Strong motion passes immediately.
    now["t"] = 7.0
    d3 = gate.evaluate(moved)
    assert d3.keep is True and d3.reason == "motion" and d3.motion >= 12.0
