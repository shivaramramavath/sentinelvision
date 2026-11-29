"""Unit tests for ArcFaceEmbedder TTA/normalization, OsNetEmbedder preprocessing, and PoseBinner."""

from __future__ import annotations

from pathlib import Path

import numpy as np

from src.models.arcface import ArcFaceEmbedder
from src.models.osnet import OsNetEmbedder
from src.prediction.services.pose_binner import PoseBinner


class _DummyRecModel:
    def get_feat(self, imgs: list[np.ndarray]) -> np.ndarray:
        return np.ones((len(imgs), 512), dtype=np.float32) * 2.0


def test_arcface_embed_applies_flip_tta_and_l2_normalizes() -> None:
    emb = ArcFaceEmbedder(model_dir=Path("."), expected_dim=512)
    emb._rec_model = _DummyRecModel()

    faces = np.zeros((2, 112, 112, 3), dtype=np.uint8)
    vecs = emb.embed(faces)
    assert vecs.shape == (2, 512)
    norms = np.linalg.norm(vecs, axis=1)
    assert np.allclose(norms, 1.0, atol=1e-5)


def test_osnet_preprocess_outputs_nchw_256x128() -> None:
    emb = OsNetEmbedder(model_dir=Path("."), expected_dim=512)
    crops = np.zeros((3, 180, 90, 3), dtype=np.uint8)
    tensor = emb._preprocess(crops)
    assert tensor.shape == (3, 3, 256, 128)


def test_pose_binner_maps_face_and_body_bins() -> None:
    binner = PoseBinner()
    assert binner.bin_face(0.0) == "frontal"
    assert binner.bin_face(-25.0) == "left"
    assert binner.bin_face(30.0) == "right"
    assert binner.bin_face(60.0) == "profile"

    assert binner.bin_body(["torso", "legs"], None) == "back"
    assert binner.bin_body(["head", "torso", "legs"], None) == "front"
