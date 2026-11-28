"""Cosine similarity separability analysis (AUC & EER) per camera pair and modality."""

from __future__ import annotations

import csv
import math
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from research.pipeline import SpikeResult


@dataclass(frozen=True)
class SimilarityPair:
    camera_a: str
    camera_b: str
    modality: Literal["face", "reid"]
    same_identity: bool
    similarity: float


def cosine_similarity(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b, strict=True))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0.0 or nb == 0.0:
        return 0.0
    return dot / (na * nb)


def compute_auc_and_eer(
    same_scores: list[float],
    diff_scores: list[float],
) -> tuple[float, float]:
    if not same_scores or not diff_scores:
        return 0.5, 0.5

    # Exact Mann-Whitney U AUC
    wins = 0.0
    for s in same_scores:
        for d in diff_scores:
            if s > d:
                wins += 1.0
            elif s == d:
                wins += 0.5
    auc = wins / (len(same_scores) * len(diff_scores))

    # EER sweep over unique sorted scores
    thresholds = sorted(set(same_scores + diff_scores))
    best_eer = 1.0
    best_gap = float("inf")
    for thresh in thresholds:
        far = sum(1 for d in diff_scores if d >= thresh) / len(diff_scores)
        frr = sum(1 for s in same_scores if s < thresh) / len(same_scores)
        gap = abs(far - frr)
        if gap < best_gap:
            best_gap = gap
            best_eer = 0.5 * (far + frr)

    return round(auc, 4), round(best_eer, 4)


def analyze_pairs(pairs: list[SimilarityPair]) -> list[SpikeResult]:
    grouped: dict[tuple[str, str, Literal["face", "reid"]], list[SimilarityPair]] = {}
    for pair in pairs:
        a, b = sorted((pair.camera_a, pair.camera_b))
        grouped.setdefault((a, b, pair.modality), []).append(pair)

    results: list[SpikeResult] = []
    for (cam_a, cam_b, modality), items in sorted(grouped.items()):
        same = [p.similarity for p in items if p.same_identity]
        diff = [p.similarity for p in items if not p.same_identity]
        auc, eer = compute_auc_and_eer(same, diff)
        same_mean = round(sum(same) / len(same), 4) if same else 0.0
        diff_mean = round(sum(diff) / len(diff), 4) if diff else 0.0
        results.append(
            SpikeResult(
                camera_pair=(cam_a, cam_b),
                modality=modality,
                auc=auc,
                eer=eer,
                same_mean=same_mean,
                diff_mean=diff_mean,
                n_pairs=len(items),
            )
        )
    return results


def write_separability_csv(results: list[SpikeResult], out_csv: Path) -> None:
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "camera_a",
        "camera_b",
        "modality",
        "auc",
        "eer",
        "same_mean",
        "diff_mean",
        "n_pairs",
    ]
    with out_csv.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        for r in results:
            writer.writerow(
                {
                    "camera_a": r.camera_pair[0],
                    "camera_b": r.camera_pair[1],
                    "modality": r.modality,
                    "auc": r.auc,
                    "eer": r.eer,
                    "same_mean": r.same_mean,
                    "diff_mean": r.diff_mean,
                    "n_pairs": r.n_pairs,
                }
            )
