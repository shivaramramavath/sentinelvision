"""CLI script reporting pass and fail counts per quality-gate predicate over a folder."""

from __future__ import annotations

import argparse
import time
from collections import Counter
from pathlib import Path

import cv2

from src.inference.pipeline.gate.config import load_gate_config
from src.inference.pipeline.gate.quality import build_body_gate, build_face_gate


def run_report(folder: Path, kind: str) -> int:
    cfg = load_gate_config()
    chain = build_face_gate(cfg) if kind == "face" else build_body_gate(cfg)

    image_paths = sorted(
        p for p in folder.iterdir() if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
    )
    if not image_paths:
        print(f"No images found in {folder}")
        return 1

    fail_counts: Counter[str] = Counter()
    passed_count = 0
    latencies_ms: list[float] = []

    for p in image_paths:
        img = cv2.imread(str(p))
        if img is None:
            continue
        t0 = time.perf_counter()
        res = chain.evaluate(img, {})
        latencies_ms.append((time.perf_counter() - t0) * 1000.0)
        if res.passed:
            passed_count += 1
        for reason in res.reasons:
            fail_counts[reason] += 1

    total = len(latencies_ms)
    print(
        f"Gate report ({kind}) — {total} images: "
        f"{passed_count} passed, {total - passed_count} failed"
    )
    for pred in chain.predicates:
        fails = fail_counts.get(pred.name, 0)
        print(f"  {pred.name:14s}: pass={total - fails}  fail={fails}")
    if latencies_ms:
        latencies_ms.sort()
        p95 = latencies_ms[int(0.95 * (len(latencies_ms) - 1))]
        print(f"  latency p95   : {p95:.2f} ms")
    return 0


def main() -> None:
    parser = argparse.ArgumentParser(description="Run quality gate report over an image folder.")
    parser.add_argument("folder", type=Path, help="Folder of cropped images")
    parser.add_argument("--kind", choices=["face", "body"], default="face")
    args = parser.parse_args()
    raise SystemExit(run_report(args.folder, args.kind))


if __name__ == "__main__":
    main()
