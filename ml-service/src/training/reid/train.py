"""CLI entrypoint for Re-ID training (`python -m src.training.reid.train --config ...`)."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

import yaml


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="SentinelVision Re-ID cross-domain trainer.")
    parser.add_argument("--config", type=Path, default=Path("configs/reid_osnet.yaml"))
    parser.add_argument("--market-root", type=Path, default=Path("datasets/market1501"))
    parser.add_argument("--msmt-root", type=Path, default=Path("datasets/msmt17"))
    parser.add_argument("--campus-manifest", type=Path, default=Path("datasets/campus.json"))
    args = parser.parse_args(argv)

    if not args.config.exists():
        print(f"Config not found: {args.config}", file=sys.stderr)
        return 2

    cfg = yaml.safe_load(args.config.read_text(encoding="utf-8"))
    missing = [
        str(p)
        for p in (args.market_root, args.msmt_root, args.campus_manifest)
        if not p.exists()
    ]
    if missing:
        print(
            json.dumps(
                {
                    "status": "BLOCKED",
                    "reason": "Required Re-ID datasets / frozen own-data manifest not present",
                    "missing": missing,
                    "config": cfg,
                },
                indent=2,
            )
        )
        return 0

    print(json.dumps({"status": "READY", "backbone": cfg.get("backbone")}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
