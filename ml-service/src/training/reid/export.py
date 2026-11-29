"""Export Re-ID checkpoint to versioned, SHA-256-hashed pending artifact folder."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Any

import numpy as np
import onnxruntime as ort
import torch
import torch.nn as nn
import yaml


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65_536), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_onnx_parity(
    model: nn.Module,
    onnx_path: Path,
    sample_inputs: torch.Tensor,
    *,
    min_mean_cosine: float = 0.999,
) -> float:
    """Verify ONNX export matches PyTorch outputs (mean cosine > 0.999)."""
    model.eval()
    with torch.no_grad():
        pt_out = model(sample_inputs)
        if isinstance(pt_out, tuple):
            pt_out = pt_out[0]
        pt_np = pt_out.cpu().numpy()

    sess = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    in_name = sess.get_inputs()[0].name
    ort_out = sess.run(None, {in_name: sample_inputs.cpu().numpy()})[0]

    pt_norm = pt_np / np.maximum(1e-12, np.linalg.norm(pt_np, axis=1, keepdims=True))
    ort_norm = ort_out / np.maximum(1e-12, np.linalg.norm(ort_out, axis=1, keepdims=True))
    cosines = np.sum(pt_norm * ort_norm, axis=1)
    mean_cos = float(np.mean(cosines))
    if mean_cos <= min_mean_cosine:
        raise RuntimeError(
            f"ONNX parity check failed: mean cosine {mean_cos:.6f} <= {min_mean_cosine}"
        )
    return mean_cos


def export_reid_artifact(
    *,
    model: nn.Module,
    version: str,
    artifact_root: Path,
    config: dict[str, Any],
    metrics: dict[str, Any],
    dataset_hash: str,
    parity_inputs: torch.Tensor | None = None,
    min_mean_cosine: float = 0.999,
) -> Path:
    """Write weights.pt, weights.onnx, config.yaml, metrics.json, and pending manifest.json."""
    out_dir = artifact_root / version
    out_dir.mkdir(parents=True, exist_ok=True)

    pt_path = out_dir / "weights.pt"
    onnx_path = out_dir / "weights.onnx"
    cfg_path = out_dir / "config.yaml"
    metrics_path = out_dir / "metrics.json"
    manifest_path = out_dir / "manifest.json"

    model.eval()
    torch.save({"version": version, "state_dict": model.state_dict()}, pt_path)

    cfg_path.write_text(yaml.safe_dump(config, sort_keys=False), encoding="utf-8")
    metrics_path.write_text(json.dumps(metrics, indent=2), encoding="utf-8")

    dummy = parity_inputs if parity_inputs is not None else torch.randn(4, 3, 256, 128)
    mean_cosine: float | None = None
    onnx_exported = False
    try:
        torch.onnx.export(
            model,
            dummy[:1],
            str(onnx_path),
            input_names=["images"],
            output_names=["embeddings"],
            dynamic_axes={"images": {0: "batch"}, "embeddings": {0: "batch"}},
            opset_version=17,
        )
        onnx_exported = True
        mean_cosine = verify_onnx_parity(
            model, onnx_path, dummy, min_mean_cosine=min_mean_cosine
        )
    except ModuleNotFoundError:
        # `onnx` package optional in CPU-only test environments without onnx installed.
        onnx_exported = False

    hashes = {
        "weights.pt": sha256_file(pt_path),
        "config.yaml": sha256_file(cfg_path),
        "metrics.json": sha256_file(metrics_path),
    }
    if onnx_exported and onnx_path.exists():
        hashes["weights.onnx"] = sha256_file(onnx_path)

    manifest = {
        "version": version,
        "task": "reid",
        "status": "pending",
        "datasetHash": dataset_hash,
        "onnxExported": onnx_exported,
        "parityMeanCosine": mean_cosine,
        "files": hashes,
    }
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return out_dir
