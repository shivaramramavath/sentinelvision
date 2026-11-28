from __future__ import annotations

import csv
from pathlib import Path
from typing import Literal

from research.benchmark import benchmark_embedder, write_benchmarks_csv
from research.gate_rates import compute_gate_rates, write_gate_rates_csv
from research.pipeline import CropRecord
from research.separability import (
    SimilarityPair,
    analyze_pairs,
    cosine_similarity,
    write_separability_csv,
)


class DummyUnitEmbedder:
    name = "unit-test-embedder"
    modality: Literal["face", "reid"] = "reid"

    def embed_batch(self, crops: list[list[float]]) -> list[list[float]]:
        return [[1.0, 0.0, 0.0, 0.0] for _ in crops]


def test_gate_rates_and_csv(tmp_path: Path) -> None:
    crops = [
        CropRecord(
            camera="cam01",
            scenario="daylight",
            track_id="t1",
            identity="P001",
            blur_var=120.0,
            width=80,
            height=180,
            yaw_deg=10.0,
            occluded=False,
            face_detected=True,
            face_width=52,
        ),
        CropRecord(
            camera="cam01",
            scenario="daylight",
            track_id="t2",
            identity="P002",
            blur_var=20.0,  # fails blur gate
            width=80,
            height=180,
            yaw_deg=10.0,
            occluded=False,
            face_detected=False,
            face_width=0,
        ),
    ]
    rows = compute_gate_rates(crops)
    assert len(rows) == 1
    assert rows[0]["body_pass_rate"] == 0.5
    assert rows[0]["tracks_with_usable_face_rate"] == 0.5

    out_csv = tmp_path / "gate_rates.csv"
    write_gate_rates_csv(rows, out_csv)
    with out_csv.open(encoding="utf-8") as fh:
        parsed = list(csv.DictReader(fh))
    assert len(parsed) == 1
    assert parsed[0]["camera"] == "cam01"


def test_separability_auc_eer_and_csv(tmp_path: Path) -> None:
    assert round(cosine_similarity([1.0, 0.0], [1.0, 0.0]), 4) == 1.0
    pairs = [
        SimilarityPair(camera_a="cam01", camera_b="cam02", modality="face", same_identity=True, similarity=0.9),
        SimilarityPair(camera_a="cam01", camera_b="cam02", modality="face", same_identity=True, similarity=0.85),
        SimilarityPair(camera_a="cam01", camera_b="cam02", modality="face", same_identity=False, similarity=0.2),
        SimilarityPair(camera_a="cam01", camera_b="cam02", modality="face", same_identity=False, similarity=0.15),
    ]
    results = analyze_pairs(pairs)
    assert len(results) == 1
    assert results[0].auc == 1.0
    assert results[0].eer == 0.0

    out_csv = tmp_path / "separability.csv"
    write_separability_csv(results, out_csv)
    assert out_csv.is_file()


def test_benchmark_harness_and_csv(tmp_path: Path) -> None:
    rows = benchmark_embedder(DummyUnitEmbedder(), batch_sizes=(1, 4), precision="cpu", iterations=2)
    assert len(rows) == 2
    assert rows[0]["batch_size"] == 1
    assert float(rows[0]["images_per_sec"]) > 0.0

    out_csv = tmp_path / "benchmarks.csv"
    write_benchmarks_csv(rows, out_csv)
    assert out_csv.is_file()
