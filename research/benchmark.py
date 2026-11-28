"""Throughput & memory benchmark harness for Phase 11."""

from __future__ import annotations

import csv
import time
from pathlib import Path

from research.pipeline import IEmbedder


def benchmark_embedder(
    embedder: IEmbedder,
    batch_sizes: tuple[int, ...] = (1, 8, 16, 32),
    precision: str = "fp32",
    iterations: int = 5,
) -> list[dict[str, str | int | float]]:
    rows: list[dict[str, str | int | float]] = []
    for batch_size in batch_sizes:
        dummy_batch = [[0.1] * 16 for _ in range(batch_size)]
        # Warm-up
        embedder.embed_batch(dummy_batch)

        start = time.perf_counter()
        for _ in range(iterations):
            embedder.embed_batch(dummy_batch)
        elapsed = time.perf_counter() - start
        images_per_sec = (batch_size * iterations) / elapsed if elapsed > 0 else 0.0

        rows.append(
            {
                "model": embedder.name,
                "modality": embedder.modality,
                "precision": precision,
                "batch_size": batch_size,
                "images_per_sec": round(images_per_sec, 2),
                "elapsed_ms_per_batch": round((elapsed / iterations) * 1000.0, 3),
            }
        )
    return rows


def write_benchmarks_csv(rows: list[dict[str, str | int | float]], out_csv: Path) -> None:
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "model",
        "modality",
        "precision",
        "batch_size",
        "images_per_sec",
        "elapsed_ms_per_batch",
    ]
    with out_csv.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
