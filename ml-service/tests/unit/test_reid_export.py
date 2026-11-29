"""Unit tests for Re-ID artifact export and SHA-256 pending manifest."""

from __future__ import annotations

import json
from pathlib import Path

import torch

from src.models.deep_learning.reid import OsnetReidModel
from src.training.reid.export import export_reid_artifact, sha256_file


def test_export_reid_artifact_writes_hashed_pending_manifest(tmp_path: Path) -> None:
    model = OsnetReidModel(num_classes=4)
    dummy = torch.randn(4, 3, 64, 32)
    out_dir = export_reid_artifact(
        model=model,
        version="reid-v1",
        artifact_root=tmp_path / "artifacts" / "reid",
        config={"backbone": "osnet_x1_0", "seed": 42},
        metrics={"ownVal": {"mAP": 0.68, "Rank-1": 0.76}},
        dataset_hash="deadbeef1234",
        parity_inputs=dummy,
    )

    manifest = json.loads((out_dir / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["status"] == "pending"
    assert manifest["datasetHash"] == "deadbeef1234"
    assert manifest["files"]["weights.pt"] == sha256_file(out_dir / "weights.pt")
    assert manifest["files"]["config.yaml"] == sha256_file(out_dir / "config.yaml")
    assert manifest["files"]["metrics.json"] == sha256_file(out_dir / "metrics.json")
    if manifest["onnxExported"]:
        assert manifest["parityMeanCosine"] > 0.999
