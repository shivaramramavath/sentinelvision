"""Unit tests for FusionFeatures fixed ordering and FusionDatasetBuilder."""

from __future__ import annotations

import pytest

from src.models.classical.fusion.features import (
    FEATURE_ORDER,
    FusionDatasetBuilder,
    LabelledTrackCasePair,
    build_features,
)


def test_fusion_features_masks_face_and_preserves_order() -> None:
    assert FEATURE_ORDER == ["mf_face", "reid", "temporal", "camera", "q_face", "q_body", "mf"]

    unmasked = build_features(
        s_face=0.8, s_reid=0.6, s_temporal=0.9, s_camera=0.7, q_face=0.85, q_body=0.75, mf=0
    )
    vec = unmasked.to_vector()
    assert list(vec) == pytest.approx([0.0, 0.6, 0.9, 0.7, 0.85, 0.75, 0.0], abs=1e-6)


def test_dataset_builder_rejects_calibration_test_overlap() -> None:
    FusionDatasetBuilder.assert_disjoint_identities({"id-1", "id-2"}, {"id-3", "id-4"})
    with pytest.raises(ValueError, match="overlap"):
        FusionDatasetBuilder.assert_disjoint_identities({"id-1", "id-2"}, {"id-2", "id-3"})

    pairs = [
        LabelledTrackCasePair(
            "t1",
            "c1",
            "id-1",
            build_features(
                s_face=0.8,
                s_reid=0.7,
                s_temporal=0.9,
                s_camera=0.8,
                q_face=0.8,
                q_body=0.8,
                mf=1,
            ),
            label=1,
        )
    ]
    x, y = FusionDatasetBuilder.to_arrays(pairs)
    assert x.shape == (1, 7) and list(y) == [1]
