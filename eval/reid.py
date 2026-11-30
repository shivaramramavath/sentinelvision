from __future__ import annotations

import argparse
import json
import sys
from datetime import date
from pathlib import Path
from typing import Callable

import numpy as np
from eval.common.loaders import ReidSplitLoader
from eval.common.metrics import (
    BaseEvaluator,
    compute_cmc_map,
    detect_hardware,
    file_sha256,
    log_results_to_mlflow,
    set_deterministic_seed,
)
from eval.common.types import EvalResult


class ReidEvaluator(BaseEvaluator):
    """Evaluates OSNet / Re-ID embedder on Market-1501 and MSMT17 official splits."""

    def __init__(
        self,
        market1501_dir: str | None = None,
        msmt17_dir: str | None = None,
        model_name: str = "osnet-x1-0",
        model_path: str | None = None,
        embed_fn: Callable[[Path], np.ndarray] | None = None,
        seed: int = 42,
        command: str = "python eval/reid.py",
    ) -> None:
        self.market1501_dir = market1501_dir
        self.msmt17_dir = msmt17_dir
        self.model_name = model_name
        self.model_path = model_path
        self.embed_fn = embed_fn
        self.seed = seed
        self.command = command

    def _extract(self, samples: list) -> tuple[np.ndarray, list[int], list[int]]:
        if self.embed_fn is None:
            raise RuntimeError(
                "BLOCKED: Active Re-ID model weights/embedder not loaded. "
                "Provide --model-path with pinned OSNet weights."
            )
        feats = np.stack([self.embed_fn(s.image_path) for s in samples], axis=0)
        pids = [s.pid for s in samples]
        camids = [s.camid for s in samples]
        return feats, pids, camids

    def evaluate(self) -> list[EvalResult]:
        set_deterministic_seed(self.seed)
        today = date.today().isoformat()
        sha = file_sha256(self.model_path)
        hw = detect_hardware()
        loader = ReidSplitLoader()
        results: list[EvalResult] = []

        for dataset_name, path in [
            ("Market-1501", self.market1501_dir),
            ("MSMT17", self.msmt17_dir),
        ]:
            if not path:
                continue
            query, gallery = loader.load(path, dataset_name)
            qf, qp, qc = self._extract(query)
            gf, gp, gc = self._extract(gallery)
            rank1, m_ap = compute_cmc_map(qf, qp, qc, gf, gp, gc)
            for metric_name, val in [("rank1", rank1), ("mAP", m_ap)]:
                results.append(
                    EvalResult(
                        date=today,
                        model=self.model_name,
                        weights_sha256=sha,
                        dataset=dataset_name,
                        metric=metric_name,
                        value=val,
                        hardware=hw,
                        command=self.command,
                    )
                )

        if not results:
            raise ValueError("Provide --market1501 and/or --msmt17 dataset paths.")
        return results


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate Re-ID on Market-1501 and MSMT17")
    parser.add_argument("--market1501", help="Path to Market-1501 root")
    parser.add_argument("--msmt17", help="Path to MSMT17 root")
    parser.add_argument("--model-name", default="osnet-x1-0")
    parser.add_argument("--model-path", help="Path to pinned Re-ID weights")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    cmd = "python " + " ".join(sys.argv)
    evaluator = ReidEvaluator(
        market1501_dir=args.market1501,
        msmt17_dir=args.msmt17,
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
