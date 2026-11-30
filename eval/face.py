from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path
from typing import Callable

import numpy as np

from eval.common.loaders import IjbcLoader, LfwPairsLoader
from eval.common.metrics import (
    BaseEvaluator,
    compute_roc_auc_tar_far,
    compute_verification_accuracy,
    detect_hardware,
    file_sha256,
    l2_normalize,
    log_results_to_mlflow,
    set_deterministic_seed,
)
from eval.common.types import EvalResult


class FaceEvaluator(BaseEvaluator):
    """Evaluates the active ArcFace embedder on LFW and (if licensed) IJB-C."""

    def __init__(
        self,
        lfw_dir: str | None = None,
        ijbc_dir: str | None = None,
        model_name: str = "arcface-r50",
        model_path: str | None = None,
        embed_fn: Callable[[Path], np.ndarray] | None = None,
        seed: int = 42,
        command: str = "python eval/face.py",
    ) -> None:
        self.lfw_dir = lfw_dir
        self.ijbc_dir = ijbc_dir
        self.model_name = model_name
        self.model_path = model_path
        self.embed_fn = embed_fn
        self.seed = seed
        self.command = command

    def _score_pairs(self, pairs: list) -> tuple[list[float], list[int]]:
        if self.embed_fn is None:
            raise RuntimeError(
                "BLOCKED: Active ArcFace model weights/embedder not loaded. "
                "Provide --model-path with pinned ArcFace weights."
            )
        scores: list[float] = []
        labels: list[int] = []
        for pair in pairs:
            e1 = l2_normalize(self.embed_fn(pair.left_path).reshape(1, -1))[0]
            e2 = l2_normalize(self.embed_fn(pair.right_path).reshape(1, -1))[0]
            scores.append(float(np.dot(e1, e2)))
            labels.append(pair.is_same)
        return scores, labels

    def evaluate(self) -> list[EvalResult]:
        set_deterministic_seed(self.seed)
        today = date.today().isoformat()
        sha = file_sha256(self.model_path)
        hw = detect_hardware()
        results: list[EvalResult] = []

        if self.lfw_dir:
            pairs = LfwPairsLoader().load(self.lfw_dir)
            scores, labels = self._score_pairs(pairs)
            acc = compute_verification_accuracy(scores, labels)
            results.append(
                EvalResult(
                    date=today,
                    model=self.model_name,
                    weights_sha256=sha,
                    dataset="LFW",
                    metric="accuracy",
                    value=acc,
                    hardware=hw,
                    command=self.command,
                )
            )

        if self.ijbc_dir:
            pairs = IjbcLoader().load(self.ijbc_dir)
            scores, labels = self._score_pairs(pairs)
            tar_map = compute_roc_auc_tar_far(scores, labels, (1e-3, 1e-4))
            for metric_name, val in tar_map.items():
                results.append(
                    EvalResult(
                        date=today,
                        model=self.model_name,
                        weights_sha256=sha,
                        dataset="IJB-C",
                        metric=metric_name,
                        value=val,
                        hardware=hw,
                        command=self.command,
                    )
                )

        if not results:
            raise ValueError("Provide --lfw and/or --ijbc dataset paths.")
        return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate ArcFace on LFW and IJB-C")
    parser.add_argument("--lfw", help="Path to LFW dataset root")
    parser.add_argument("--ijbc", help="Path to licensed IJB-C dataset root")
    parser.add_argument("--model-name", default="arcface-r50")
    parser.add_argument("--model-path", help="Path to pinned ArcFace weights")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    cmd = "python " + " ".join(sys.argv)
    evaluator = FaceEvaluator(
        lfw_dir=args.lfw,
        ijbc_dir=args.ijbc,
        model_name=args.model_name,
        model_path=args.model_path,
        seed=args.seed,
        command=cmd,
    )
    results = evaluator.evaluate()
    log_results_to_mlflow(results)
    print(json.dumps([r.model_dump() for r in results], indent=2))
    print("\nMarkdown rows for docs/TESTING.md:")
    for r in results:
        print(r.to_markdown_row())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
