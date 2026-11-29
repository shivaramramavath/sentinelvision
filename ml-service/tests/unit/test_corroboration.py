"""Unit tests for FrameCorroboration policy and band-upgrade deduplication."""

from __future__ import annotations

from src.inference.matching.corroboration import FrameCorroboration, FrameHit


def test_one_lucky_frame_does_not_alert_and_two_frames_corroborate() -> None:
    policy = FrameCorroboration(min_gap_ms=250, min_frames=2, high_face_quality=0.80)
    key = ("track-1", "case-1")

    # Single body-only hit -> False
    assert policy.update(key, FrameHit(1000, "medium", {"reid"}, body_quality=0.85)) is False
    # Too close (<250 ms) -> still False
    assert policy.update(key, FrameHit(1100, "medium", {"reid"}, body_quality=0.85)) is False
    # Independent second frame (>=250 ms) -> True
    assert policy.update(key, FrameHit(1300, "medium", {"reid"}, body_quality=0.85)) is True
    # Same band re-emission is deduplicated -> False
    assert policy.update(key, FrameHit(1600, "medium", {"reid"}, body_quality=0.85)) is False
    # Band upgrade (medium -> high) re-emits -> True
    assert policy.update(key, FrameHit(1900, "high", {"reid"}, body_quality=0.90)) is True


def test_high_quality_face_emits_on_single_frame() -> None:
    policy = FrameCorroboration(min_gap_ms=250, min_frames=2, high_face_quality=0.80)
    assert (
        policy.update(
            ("track-2", "case-1"),
            FrameHit(1000, "high", {"face", "reid"}, face_quality=0.88),
        )
        is True
    )
