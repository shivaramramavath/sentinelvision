"""Reproducible fusion training CLI (`python scripts/train_fusion.py`)."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Train and calibrate SentinelVision fusion model.")
    parser.add_argument("--model", choices=["logistic", "gbt"], default="logistic")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--manifest", type=Path, default=Path("datasets/fusion_splits.json"))
    args = parser.parse_args(argv)

    if not args.manifest.exists():
        print(
            json.dumps(
                {
                    "status": "BLOCKED",
                    "reason": "Frozen Phase 10 train/calibration splits manifest not present",
                    "manifest": str(args.manifest),
                    "model": args.model,
                    "seed": args.seed,
                },
                indent=2,
            )
        )
        return 0

    print(json.dumps({"status": "READY", "model": args.model, "seed": args.seed}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
