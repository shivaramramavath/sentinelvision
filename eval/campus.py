from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path
from typing import Callable

import numpy as np
from eval.common.loaders import CampusSplitLoader
from eval.common.metrics import (
    BaseEvaluator,
    compute_cmc_map,
    compute_pair_similarity_summary,
    compute_verification_accuracy,
    detect_hardware,
    file_sha256,
    l2_normalize,
    log_results_to_mlflow,
    set_deterministic_seed,
)
from eval.common.types import EvalResult


class CampusEvaluator(BaseEvaluator):
    """Evaluates Face, Re-ID, and trail/compare similarities on Phase 10 campus test split."""

    def __init__(
        self,
        manifest_path: str,
        face_model_path: str | None = None,
        reid_model_path: str | None = None,
        face_embed_fn: Callable[[Path], np.ndarray] | None = None,
        reid_embed_fn: Callable[[Path], np.ndarray] | None = None,
        seed: int = 42,
        command: str = "python eval/campus.py",
    ) -> None:
        self.manifest_path = manifest_path
        self.face_model_path = face_model_path
        self.reid_model_path = reid_model_path
        self.face_embed_fn = face_embed_fn
        self.reid_embed_fn = reid_embed_fn
        self.seed = seed
        self.command = command

    def _cosine_scores(
        self,
        pairs: list[dict],
        embed_fn: Callable[[Path], np.ndarray],
        base_dir: Path,
    ) -> list[float]:
        scores: list[float] = []
        for p in pairs:
            e1 = l2_normalize(embed_fn(base_dir / p["left"]).reshape(1, -1))[0]
            e2 = l2_normalize(embed_fn(base_dir / p["right"]).reshape(1, -1))[0]
            scores.append(float(np.dot(e1, e2)))
        return scores

    def evaluate(self) -> list[EvalResult]:
        set_deterministic_seed(self.seed)
        manifest = CampusSplitLoader().load(self.manifest_path)
        base_dir = Path(self.manifest_path).parent
        today = date.today().isoformat()
        hw = detect_hardware()
        results: list[EvalResult] = []

        if "face_pairs" in manifest and manifest["face_pairs"]:
            if self.face_embed_fn is None:
                raise RuntimeError("BLOCKED: Active face embedder required for campus face_pairs.")
            face_scores = self._cosine_scores(manifest["face_pairs"], self.face_embed_fn, base_dir)
            face_labels = [int(p["is_same"]) for p in manifest["face_pairs"]]
            acc = compute_verification_accuracy(face_scores, face_labels)
            results.append(
                EvalResult(
                    date=today,
                    model="arcface-r50",
                    weights_sha256=file_sha256(self.face_model_path),
                    dataset="Campus-Test",
                    metric="face_accuracy",
                    value=acc,
                    hardware=hw,
                    command=self.command,
                )
            )

        if "reid_query" in manifest and "reid_gallery" in manifest:
            if self.reid_embed_fn is None:
                raise RuntimeError(
                    "BLOCKED: Active Re-ID embedder required for campus Re-ID split."
                )
            qf = np.stack(
                [self.reid_embed_fn(base_dir / s["path"]) for s in manifest["reid_query"]],
                axis=0,
            )
            gf = np.stack(
                [self.reid_embed_fn(base_dir / s["path"]) for s in manifest["reid_gallery"]],
                axis=0,
            )
            r1, m_ap = compute_cmc_map(
                qf,
                [s["pid"] for s in manifest["reid_query"]],
                [s["camid"] for s in manifest["reid_query"]],
                gf,
                [s["pid"] for s in manifest["reid_gallery"]],
                [s["camid"] for s in manifest["reid_gallery"]],
            )
            reid_sha = file_sha256(self.reid_model_path)
            results.extend(
                [
                    EvalResult(
                        date=today,
                        model="osnet-x1-0",
                        weights_sha256=reid_sha,
                        dataset="Campus-Test",
                        metric="reid_rank1",
                        value=r1,
                        hardware=hw,
                        command=self.command,
                    ),
                    EvalResult(
                        date=today,
                        model="osnet-x1-0",
                        weights_sha256=reid_sha,
                        dataset="Campus-Test",
                        metric="reid_mAP",
                        value=m_ap,
                        hardware=hw,
                        command=self.command,
                    ),
                ]
            )

        trail = manifest.get("trail_pairs")
        if trail:
            if self.reid_embed_fn is None:
                raise RuntimeError("BLOCKED: Active Re-ID embedder required for trail_pairs.")
            sd = self._cosine_scores(trail.get("same_day", []), self.reid_embed_fn, base_dir)
            cc = self._cosine_scores(trail.get("clothing_change", []), self.reid_embed_fn, base_dir)
            la = self._cosine_scores(trail.get("lookalikes", []), self.reid_embed_fn, base_dir)
            summary = compute_pair_similarity_summary(sd, cc, la)
            reid_sha = file_sha256(self.reid_model_path)
            for k, v in summary.items():
                results.append(
                    EvalResult(
                        date=today,
                        model="osnet-x1-0",
                        weights_sha256=reid_sha,
                        dataset="Campus-Trail",
                        metric=k,
                        value=v,
                        hardware=hw,
                        command=self.command,
                    )
                )

        if not results:
            raise ValueError("Campus manifest contained no evaluation splits.")
        return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate models on Phase 10 campus split")
    parser.add_argument(
        "--campus-manifest", required=True, help="Path to campus test manifest JSON"
    )
    parser.add_argument("--face-model-path", help="Path to pinned face weights")
    parser.add_argument("--reid-model-path", help="Path to pinned Re-ID weights")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    cmd = "python " + " ".join(sys.argv)
    evaluator = CampusEvaluator(
        manifest_path=args.campus_manifest,
        face_model_path=args.face_model_path,
        reid_model_path=args.reid_model_path,
        seed=args.seed,
        command=cmd,
    )
    results = evaluator.evaluate()
    log_results_to_mlflow(results)
    print(json.dumps([r.model_dump() for r in results], indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
