"""Re-ID evaluator computing Rank-1, Rank-5, and mAP with same-camera & junk exclusion."""

from __future__ import annotations

from collections.abc import Callable

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

from src.core.base_evaluator import BaseEvaluator


def compute_cmc_map(
    distmat: np.ndarray,
    q_pids: np.ndarray,
    g_pids: np.ndarray,
    q_camids: np.ndarray,
    g_camids: np.ndarray,
    *,
    max_rank: int = 50,
) -> dict[str, float]:
    """Compute Market-1501 CMC (Rank-1, Rank-5) and mAP excluding same-camera & junk."""
    num_q, num_g = distmat.shape
    if num_q == 0 or num_g == 0:
        return {"Rank-1": 0.0, "Rank-5": 0.0, "mAP": 0.0}

    eff_rank = min(max_rank, num_g)
    indices = np.argsort(distmat, axis=1)
    matches = (g_pids[indices] == q_pids[:, np.newaxis]).astype(np.int32)

    all_cmc: list[np.ndarray] = []
    all_ap: list[float] = []

    for q_idx in range(num_q):
        q_pid = q_pids[q_idx]
        q_camid = q_camids[q_idx]

        order = indices[q_idx]
        remove = (g_pids[order] == q_pid) & (g_camids[order] == q_camid)
        remove |= g_pids[order] <= 0  # junk / distractor exclusion (pid <= 0)
        keep = ~remove

        raw_cmc = matches[q_idx][keep]
        if not np.any(raw_cmc):
            continue

        cmc = raw_cmc.cumsum()
        cmc[cmc > 1] = 1
        padded = np.zeros(eff_rank, dtype=np.float64)
        n_copy = min(eff_rank, len(cmc))
        padded[:n_copy] = cmc[:n_copy]
        if n_copy < eff_rank and n_copy > 0:
            padded[n_copy:] = padded[n_copy - 1]
        all_cmc.append(padded)

        num_rel = float(raw_cmc.sum())
        tmp_cmc = raw_cmc.cumsum()
        precision = tmp_cmc / (np.arange(len(raw_cmc), dtype=np.float64) + 1.0)
        ap = float((precision * raw_cmc).sum() / num_rel)
        all_ap.append(ap)

    if not all_cmc:
        return {"Rank-1": 0.0, "Rank-5": 0.0, "mAP": 0.0}

    cmc_curve = np.mean(np.stack(all_cmc, axis=0), axis=0)
    rank5_idx = min(4, len(cmc_curve) - 1)
    return {
        "Rank-1": float(cmc_curve[0]),
        "Rank-5": float(cmc_curve[rank5_idx]),
        "mAP": float(np.mean(all_ap)),
    }


class ReidEvaluator(BaseEvaluator):
    """Extracts L2-normalised query/gallery embeddings and computes Rank-1, Rank-5, mAP."""

    def __init__(
        self,
        split_loader: Callable[
            [str],
            tuple[torch.Tensor, np.ndarray, np.ndarray, torch.Tensor, np.ndarray, np.ndarray],
        ],
        *,
        device: str = "cpu",
    ) -> None:
        self._split_loader = split_loader
        self._device = torch.device(device)

    @torch.no_grad()
    def evaluate(self, model: nn.Module, split: str) -> dict[str, float]:
        q_imgs, q_pids, q_cams, g_imgs, g_pids, g_cams = self._split_loader(split)
        was_training = model.training
        model.eval()
        try:
            q_emb = model(q_imgs.to(self._device))
            g_emb = model(g_imgs.to(self._device))
            if isinstance(q_emb, tuple):
                q_emb = q_emb[0]
            if isinstance(g_emb, tuple):
                g_emb = g_emb[0]
            q_emb = F.normalize(q_emb, p=2, dim=1).cpu().numpy()
            g_emb = F.normalize(g_emb, p=2, dim=1).cpu().numpy()
        finally:
            if was_training:
                model.train()

        # Squared Euclidean distance on L2-normalised vectors: 2 - 2 * cosine.
        sim = np.clip(q_emb @ g_emb.T, -1.0, 1.0)
        distmat = np.maximum(0.0, 2.0 - 2.0 * sim)
        return compute_cmc_map(distmat, q_pids, g_pids, q_cams, g_cams)
