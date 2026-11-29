"""Offline harness running matcher + pose weighting + Welford normalisation over validation data."""

from __future__ import annotations

import argparse
import json
import math
import statistics
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np

from src.inference.matching.camera_stats import ICameraStats, RedisCameraStats, is_non_match_sample
from src.inference.matching.case_score import CaseScorer
from src.inference.matching.matcher import IMatcher, group_top_two_by_case
from src.inference.matching.pose_weights import PoseWeightTable
from src.infrastructure.pinecone_store import Modality


@dataclass(frozen=True)
class HarnessSample:
    camera_id: str
    modality: Modality
    embedding: np.ndarray
    pose_bin: str
    present_case_ids: set[str]


def _mean_std(values: list[float]) -> tuple[float, float]:
    if not values:
        return 0.0, 0.0
    if len(values) == 1:
        return values[0], 0.0
    return statistics.mean(values), statistics.stdev(values)


def run_harness(
    samples: list[HarnessSample],
    *,
    matcher: IMatcher,
    case_scorer: CaseScorer,
    camera_stats: ICameraStats,
) -> dict[str, Any]:
    """Run matcher + normalisation over samples and report per-camera distributions."""
    per_cam_raw_nonmatch: dict[str, list[float]] = {}
    per_cam_norm_nonmatch: dict[str, list[float]] = {}
    enrolled_scores: list[float] = []
    non_enrolled_scores: list[float] = []

    # Pass 1: accumulate per-camera non-match Welford statistics.
    scored_rows: list[tuple[HarnessSample, str, float]] = []
    for sample in samples:
        matches = matcher.match(sample.modality, sample.embedding, top_k=10)
        grouped = group_top_two_by_case(matches)
        for case_id, items in grouped.items():
            cs = case_scorer.score_case(
                case_id=case_id,
                modality=sample.modality,
                query_pose=sample.pose_bin,
                matches=items,
            )
            scored_rows.append((sample, case_id, cs.score))
            if is_non_match_sample(
                cs.score,
                present_case_ids=sample.present_case_ids,
                candidate_case_id=case_id,
            ):
                camera_stats.update(sample.camera_id, sample.modality, cs.score)
                per_cam_raw_nonmatch.setdefault(sample.camera_id, []).append(cs.score)
                non_enrolled_scores.append(cs.score)
            else:
                enrolled_scores.append(cs.score)

    # Pass 2: normalise scores using warmed-up per-camera stats.
    for sample, case_id, raw_score in scored_rows:
        z, warming_up = camera_stats.normalise(sample.camera_id, sample.modality, raw_score)
        if not warming_up and z is not None and case_id not in sample.present_case_ids:
            per_cam_norm_nonmatch.setdefault(sample.camera_id, []).append(z)

    per_camera: dict[str, Any] = {}
    for cam_id, raw_vals in sorted(per_cam_raw_nonmatch.items()):
        raw_m, raw_s = _mean_std(raw_vals)
        norm_vals = per_cam_norm_nonmatch.get(cam_id, [])
        norm_m, norm_s = _mean_std(norm_vals)
        per_camera[cam_id] = {
            "count": len(raw_vals),
            "rawMean": round(raw_m, 4),
            "rawStd": round(raw_s, 4),
            "normMean": round(norm_m, 4) if norm_vals else None,
            "normStd": round(norm_s, 4) if norm_vals else None,
        }

    raw_means = [v["rawMean"] for v in per_camera.values()]
    norm_means = [v["normMean"] for v in per_camera.values() if v["normMean"] is not None]
    raw_gap = (max(raw_means) - min(raw_means)) if len(raw_means) >= 2 else 0.0
    norm_gap = (max(norm_means) - min(norm_means)) if len(norm_means) >= 2 else 0.0

    enr_mean, _ = _mean_std(enrolled_scores)
    non_mean, _ = _mean_std(non_enrolled_scores)
    return {
        "perCamera": per_camera,
        "rawCrossCameraGap": round(raw_gap, 4),
        "normCrossCameraGap": round(norm_gap, 4),
        "enrolledMean": round(enr_mean, 4) if enrolled_scores else None,
        "nonEnrolledMean": round(non_mean, 4) if non_enrolled_scores else None,
        "gapNarrowed": bool(norm_means and math.isfinite(norm_gap) and norm_gap < raw_gap),
    }


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description="Offline Phase 37 matcher & normalisation harness."
    )
    parser.add_argument("--manifest", type=Path, default=Path("tests/data/val_manifest.json"))
    args = parser.parse_args(argv)

    if not args.manifest.exists():
        print(
            json.dumps(
                {
                    "status": "BLOCKED",
                    "reason": f"Validation manifest not found at {args.manifest}",
                },
                indent=2,
            )
        )
        return 0

    _ = PoseWeightTable()
    _ = CaseScorer()
    _ = RedisCameraStats
    print(json.dumps({"status": "READY", "manifest": str(args.manifest)}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
