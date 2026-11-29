"""TensorRT inference backend (uses ONNX Runtime TensorrtExecutionProvider when available)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np

from src.core.exceptions.errors import MLServiceError
from src.inference.perf.backends import BaseBackendPredictor


class TensorRtBackend(BaseBackendPredictor):
    backend_name = "trt"

    def __init__(
        self,
        *,
        model_path: Path | str,
        device: str = "cuda",
        fp16: bool = True,
    ) -> None:
        super().__init__(fp16=fp16)
        self._model_path = Path(model_path)
        self._device = device
        self._session: Any = None
        self._input_name: str = "input"

    def _load_impl(self) -> None:
        if not self._model_path.exists():
            raise MLServiceError(
                "TRT_MODEL_NOT_FOUND",
                f"Model not found at {self._model_path}",
                status_code=404,
            )
        try:
            import onnxruntime as ort
        except ImportError as exc:
            raise MLServiceError(
                "TENSORRT_UNAVAILABLE",
                "onnxruntime/TensorRT runtime is not installed in this environment",
                status_code=501,
            ) from exc
        available = ort.get_available_providers()
        if "TensorrtExecutionProvider" not in available:
            raise MLServiceError(
                "TENSORRT_UNAVAILABLE",
                "TensorrtExecutionProvider is not available on this host",
                status_code=501,
            )
        self._session = ort.InferenceSession(
            str(self._model_path),
            providers=["TensorrtExecutionProvider", "CUDAExecutionProvider"],
        )
        self._input_name = self._session.get_inputs()[0].name

    def _infer_impl(self, batch: np.ndarray) -> np.ndarray:
        assert self._session is not None
        inp = batch.astype(np.float16 if self.fp16 else np.float32)
        outputs = self._session.run(None, {self._input_name: inp})
        return np.asarray(outputs[0])
