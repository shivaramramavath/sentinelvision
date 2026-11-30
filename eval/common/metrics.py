from __future__ import annotations

import hashlib
import os
import platform
import random
from abc import ABC, abstractmethod
from pathlib import Path
from typing import Iterable, Sequence

import numpy as np

from eval.common.types import EvalResult


class BaseEvaluator(ABC):
    """Polymorphic evaluator base class for Phase 58 model evaluations."""

    @abstractmethod
    def evaluate(self) -> list[EvalResult]:
        """Run evaluation and return structured EvalResult rows."""


def set_deterministic_seed(seed: int) -> None:
    random.seed(seed)
    np.random.seed(seed)


def file_sha256(path: str | Path | None) -> str:
    if not path:
        return "unloaded"
    p = Path(path)
    if not p.is_file():
        return "missing"
    h = hashlib.sha256()
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def detect_hardware() -> str:
    try:
        import torch

        if torch.cuda.is_available():
            return torch.cuda.get_device_name(0)
    except Exception:
        pass
    return platform.processor() or platform.machine() or "cpu"


def l2_normalize(vectors: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(vectors, axis=1, keepdims=True)
    norms = np.where(norms == 0.0, 1.0, norms)
    return vectors / norms


def compute_verification_accuracy(
    scores: Sequence[float],
    labels: Sequence[int],
    num_folds: int = 10,
) -> float:
    """Compute k-fold cross-validated verification accuracy over cosine scores."""
    s = np.asarray(scores, dtype=np.float64)
    y = np.asarray(labels, dtype=np.int32)
    if len(s) == 0 or len(s) != len(y):
        raise ValueError("scores and labels must be non-empty and equal length")

    folds = max(2, min(num_folds, len(s)))
    fold_indices = np.array_split(np.arange(len(s)), folds)
    thresholds = np.linspace(-1.0, 1.0, 401)
    accs: list[float] = []

    for i in range(folds):
        val_idx = fold_indices[i]
        train_idx = np.concatenate([fold_indices[j] for j in range(folds) if j != i])
        tr_s, tr_y = s[train_idx], y[train_idx]
        va_s, va_y = s[val_idx], y[val_idx]

        best_thr = 0.0
        best_acc = -1.0
        for thr in thresholds:
            acc = float(np.mean((tr_s >= thr).astype(np.int32) == tr_y))
            if acc > best_acc:
                best_acc = acc
                best_thr = float(thr)

        val_acc = float(np.mean((va_s >= best_thr).astype(np.int32) == va_y))
        accs.append(val_acc)

    return float(np.mean(accs))


def compute_roc_auc_tar_far(
    scores: Sequence[float],
    labels: Sequence[int],
    far_targets: Iterable[float] = (1e-3, 1e-4),
) -> dict[str, float]:
    """Compute TAR at specified FAR operating points."""
    s = np.asarray(scores, dtype=np.float64)
    y = np.asarray(labels, dtype=np.int32)
    pos = s[y == 1]
    neg = s[y == 0]
    if len(pos) == 0 or len(neg) == 0:
        raise ValueError("Both positive and negative pairs are required for TAR@FAR")

    results: dict[str, float] = {}
    neg_sorted = np.sort(neg)
    for far in far_targets:
        idx = int(np.ceil((1.0 - far) * len(neg_sorted))) - 1
        idx = max(0, min(idx, len(neg_sorted) - 1))
        thr = float(neg_sorted[idx])
        tar = float(np.mean(pos >= thr))
        results[f"tar_at_far_{far:.0e}"] = tar
    return results


def compute_cmc_map(
    query_feats: np.ndarray,
    query_pids: Sequence[int],
    query_camids: Sequence[int],
    gallery_feats: np.ndarray,
    gallery_pids: Sequence[int],
    gallery_camids: Sequence[int],
) -> tuple[float, float]:
    """Compute Rank-1 and mAP with official Market-1501/MSMT17 same-camera exclusion."""
    qf = l2_normalize(np.asarray(query_feats, dtype=np.float64))
    gf = l2_normalize(np.asarray(gallery_feats, dtype=np.float64))
    qp = np.asarray(query_pids)
    qc = np.asarray(query_camids)
    gp = np.asarray(gallery_pids)
    gc = np.asarray(gallery_camids)

    sim_matrix = qf @ gf.T
    aps: list[float] = []
    rank1_hits: list[float] = []

    for i in range(len(qp)):
        order = np.argsort(-sim_matrix[i])
        valid = ~((gp[order] == qp[i]) & (gc[order] == qc[i]))
        ranked_pids = gp[order][valid]
        matches = (ranked_pids == qp[i]).astype(np.int32)
        if matches.sum() == 0:
            continue
        rank1_hits.append(float(matches[0]))
        cum_hits = np.cumsum(matches)
        precisions = cum_hits / (np.arange(len(matches)) + 1.0)
        ap = float(np.sum(precisions * matches) / matches.sum())
        aps.append(ap)

    if not aps:
        raise ValueError("No valid query identities matched in gallery")
    return float(np.mean(rank1_hits)), float(np.mean(aps))


def compute_pair_similarity_summary(
    same_day_scores: Sequence[float],
    clothing_change_scores: Sequence[float],
    lookalike_scores: Sequence[float],
) -> dict[str, float]:
    """Summarize trail & compare similarity distributions and separation gaps."""
    sd = np.asarray(same_day_scores, dtype=np.float64)
    cc = np.asarray(clothing_change_scores, dtype=np.float64)
    la = np.asarray(lookalike_scores, dtype=np.float64)
    return {
        "same_day_mean": float(np.mean(sd)) if len(sd) else 0.0,
        "clothing_change_mean": float(np.mean(cc)) if len(cc) else 0.0,
        "lookalike_mean": float(np.mean(la)) if len(la) else 0.0,
        "same_day_vs_lookalike_gap": (
            float(np.mean(sd) - np.mean(la)) if len(sd) and len(la) else 0.0
        ),
        "clothing_change_vs_lookalike_gap": (
            float(np.mean(cc) - np.mean(la)) if len(cc) and len(la) else 0.0
        ),
    }


def log_results_to_mlflow(results: list[EvalResult], experiment: str = "phase58-eval") -> None:
    tracking_uri = os.environ.get("MLFLOW_TRACKING_URI")
    if not tracking_uri or not results:
        return
    try:
        import mlflow

        mlflow.set_tracking_uri(tracking_uri)
        mlflow.set_experiment(experiment)
        with mlflow.start_run(run_name=f"{results[0].model}-{results[0].dataset}"):
            mlflow.log_params(
                {
                    "model": results[0].model,
                    "weights_sha256": results[0].weights_sha256,
                    "dataset": results[0].dataset,
                    "hardware": results[0].hardware,
                }
            )
            for row in results:
                mlflow.log_metric(row.metric, row.value)
    except Exception:
        pass
