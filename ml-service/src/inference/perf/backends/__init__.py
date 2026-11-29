"""Inference backend interface, base predictor, and Strategy factory."""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any, Literal, Protocol, runtime_checkable

import numpy as np

from src.core.exceptions.errors import MLServiceError
from src.models.base.base_predictor import BaseModelPredictor


@runtime_checkable
class IInferenceBackend(Protocol):
    backend_name: str

    def load(self) -> None: ...
    def predict(self, batch: np.ndarray) -> np.ndarray: ...


class BaseBackendPredictor(BaseModelPredictor):
    """Shared loading, timing, and FP16 casting for inference backends."""

    backend_name: str = "base"

    def __init__(self, *, fp16: bool = False) -> None:
        self.fp16 = fp16
        self._loaded = False
        self.last_latency_ms: float = 0.0

    def load(self) -> None:
        self._load_impl()
        self._loaded = True

    def _load_impl(self) -> None:
        return None

    def _infer_impl(self, batch: np.ndarray) -> np.ndarray:
        raise NotImplementedError

    def predict(self, payload: Any) -> np.ndarray:
        if not self._loaded:
            self.load()
        arr = np.asarray(payload)
        if self.fp16 and arr.dtype == np.float32:
            arr = arr.astype(np.float16)
        start = time.perf_counter()
        out = self._infer_impl(arr)
        self.last_latency_ms = round((time.perf_counter() - start) * 1000.0, 3)
        return np.asarray(out, dtype=np.float32)


def create_inference_backend(
    backend: Literal["torch", "onnx", "trt"],
    *,
    model: Any = None,
    model_path: Path | str | None = None,
    device: str = "cpu",
    fp16: bool = False,
) -> IInferenceBackend:
    from src.inference.perf.backends.onnx_backend import OnnxBackend
    from src.inference.perf.backends.tensorrt_backend import TensorRtBackend
    from src.inference.perf.backends.torch_backend import TorchBackend

    if backend == "torch":
        return TorchBackend(model=model, device=device, fp16=fp16)
    if backend == "onnx":
        if model_path is None:
            raise MLServiceError(
                "ONNX_MODEL_PATH_REQUIRED",
                "model_path is required for ONNX backend",
                status_code=400,
            )
        return OnnxBackend(model_path=model_path, device=device, fp16=fp16)
    if backend == "trt":
        if model_path is None:
            raise MLServiceError(
                "TRT_MODEL_PATH_REQUIRED",
                "model_path is required for TensorRT backend",
                status_code=400,
            )
        return TensorRtBackend(model_path=model_path, device=device, fp16=fp16)
    raise MLServiceError("UNSUPPORTED_BACKEND", f"Unknown backend: {backend}", status_code=400)
