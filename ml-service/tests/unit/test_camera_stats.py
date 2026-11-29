"""Unit tests for Welford RedisCameraStats and warm-up gating."""

from __future__ import annotations

import math

import pytest

from src.inference.matching.camera_stats import RedisCameraStats, is_non_match_sample


class FakeRedisHash:
    def __init__(self) -> None:
        self.hashes: dict[str, dict[str, str]] = {}

    def hgetall(self, key: str) -> dict[str, str]:
        return dict(self.hashes.get(key, {}))

    def hset(self, key: str, *, mapping: dict[str, str]) -> int:
        bucket = self.hashes.setdefault(key, {})
        bucket.update(mapping)
        return len(mapping)


def test_welford_mean_std_matches_hand_computed_values() -> None:
    redis_fake = FakeRedisHash()
    stats = RedisCameraStats(redis_fake, min_samples=5)

    samples = [2.0, 4.0, 4.0, 4.0, 5.0, 5.0, 7.0, 9.0]
    for s in samples:
        stats.update("cam-1", "face", s)

    n, mean, sigma = stats.get_summary("cam-1", "face")
    assert n == 8
    assert mean == pytest.approx(5.0, abs=1e-9)
    # Sample variance = 32 / 7 -> std = sqrt(32 / 7)
    expected_sigma = math.sqrt(32.0 / 7.0)
    assert sigma == pytest.approx(expected_sigma, abs=1e-9)

    z, warming_up = stats.normalise("cam-1", "face", 9.0)
    assert warming_up is False
    assert z == pytest.approx((9.0 - 5.0) / expected_sigma, abs=1e-9)


def test_camera_stats_enforces_200_sample_warmup() -> None:
    redis_fake = FakeRedisHash()
    stats = RedisCameraStats(redis_fake, min_samples=200)

    for i in range(199):
        stats.update("cam-1", "reid", 0.30 + (i % 5) * 0.01)

    z_warm, warming = stats.normalise("cam-1", "reid", 0.70)
    assert z_warm is None and warming is True

    stats.update("cam-1", "reid", 0.32)
    z_ready, warming_after = stats.normalise("cam-1", "reid", 0.70)
    assert warming_after is False
    assert z_ready is not None and z_ready > 5.0


def test_non_match_sample_rules() -> None:
    assert is_non_match_sample(0.40, non_match_ceiling=0.55) is True
    assert is_non_match_sample(0.70, non_match_ceiling=0.55) is False
    assert (
        is_non_match_sample(
            0.85,
            present_case_ids={"case-a"},
            candidate_case_id="case-b",
        )
        is True
    )
    assert (
        is_non_match_sample(
            0.85,
            present_case_ids={"case-a"},
            candidate_case_id="case-a",
        )
        is False
    )
