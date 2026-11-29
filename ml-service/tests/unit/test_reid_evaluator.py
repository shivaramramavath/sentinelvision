"""Hand-computed unit tests for ReidEvaluator and compute_cmc_map."""

from __future__ import annotations

import numpy as np
import pytest
import torch
import torch.nn as nn

from src.training.reid.evaluator import ReidEvaluator, compute_cmc_map


def test_compute_cmc_map_applies_same_camera_and_junk_exclusion() -> None:
    # Query 0: pid=1, cam=1
    # Gallery: [ (pid=1,cam=1,d=0.05 -> EXCLUDED same-cam),
    #            (pid=-1,cam=2,d=0.10 -> EXCLUDED junk),
    #            (pid=2,cam=2,d=0.20),
    #            (pid=1,cam=2,d=0.30) ]
    # Remaining order: [pid=2, pid=1] -> Rank-1=0.0, Rank-5=1.0, AP=0.5
    distmat = np.array([[0.05, 0.10, 0.20, 0.30]], dtype=np.float32)
    res = compute_cmc_map(
        distmat,
        q_pids=np.array([1]),
        g_pids=np.array([1, -1, 2, 1]),
        q_camids=np.array([1]),
        g_camids=np.array([1, 2, 2, 2]),
    )
    assert res["Rank-1"] == pytest.approx(0.0, abs=1e-6)
    assert res["Rank-5"] == pytest.approx(1.0, abs=1e-6)
    assert res["mAP"] == pytest.approx(0.5, abs=1e-6)


def test_reid_evaluator_extracts_normalized_embeddings() -> None:
    class _IdentityProj(nn.Module):
        def forward(self, x: torch.Tensor) -> torch.Tensor:
            return x.flatten(1)

    q_imgs = torch.tensor([[[[1.0, 0.0]]], [[[0.0, 1.0]]]])
    g_imgs = torch.tensor([[[[1.0, 0.0]]], [[[0.0, 1.0]]]])
    evaluator = ReidEvaluator(
        lambda _split: (
            q_imgs,
            np.array([1, 2]),
            np.array([1, 1]),
            g_imgs,
            np.array([1, 2]),
            np.array([2, 2]),
        )
    )
    metrics = evaluator.evaluate(_IdentityProj(), "val")
    assert metrics["Rank-1"] == pytest.approx(1.0, abs=1e-6)
    assert metrics["mAP"] == pytest.approx(1.0, abs=1e-6)
