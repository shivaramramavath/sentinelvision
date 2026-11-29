"""ONNX export helper for PyTorch detectors and embedders."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from src.core.exceptions.errors import MLServiceError


def export_to_onnx(
    model: Any,
    sample_input: Any,
    output_path: Path | str,
    *,
    opset_version: int = 17,
    input_names: list[str] | None = None,
    output_names: list[str] | None = None,
) -> Path:
    """Export a PyTorch nn.Module to ONNX with dynamic batch axis."""
    try:
        import torch
    except ImportError as exc:
        raise MLServiceError(
            "TORCH_UNAVAILABLE",
            "PyTorch is required to export models to ONNX",
            status_code=501,
        ) from exc

    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    in_names = input_names or ["input"]
    out_names = output_names or ["output"]

    if hasattr(model, "eval"):
        model.eval()
    torch.onnx.export(
        model,
        sample_input,
        str(out),
        opset_version=opset_version,
        input_names=in_names,
        output_names=out_names,
        dynamic_axes={in_names[0]: {0: "batch"}, out_names[0]: {0: "batch"}},
    )
    return out
