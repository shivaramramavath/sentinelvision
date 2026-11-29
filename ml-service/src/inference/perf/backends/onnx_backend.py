"""ONNX Runtime inference backend."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np

from src.core.exceptions.errors import MLServiceError
from src.inference.perf.backends import BaseBackendPredictor


class OnnxBackend(BaseBackendPredictor):
    backend_name = "onnx"

    def __init__(
        self,
        *,
        model_path: Path | str,
        device: str = "cpu",
        fp16: bool = False,
    ) -> None:
        super().__init__(fp16=fp16)
        self._model_path = Path(model_path)
        self._device = device
        self._session: Any = None
        self._input_name: str = "input"

    def _load_impl(self) -> None:
        if not self._model_path.exists():
            raise MLServiceError(
                "ONNX_MODEL_NOT_FOUND",
                f"ONNX model not found at {self._model_path}",
                status_code=404,
            )
        try:
            import onnxruntime as ort
        except ImportError as exc:
            raise MLServiceError(
                "ONNXRUNTIME_UNAVAILABLE",
                "onnxruntime is not installed in this environment",
                status_code=501,
            ) from exc
        providers = (
            ["CUDAExecutionProvider", "CPUExecutionProvider"]
            if self._device.startswith("cuda")
            else ["CPUExecutionProvider"]
        )
        self._session = ort.InferenceSession(str(self._model_path), providers=providers)
        self._input_name = self._session.get_inputs()[0].name

    def _infer_impl(self, batch: np.ndarray) -> np.ndarray:
        assert self._session is not None
        inp = batch.astype(np.float16 if self.fp16 else np.float32)
        outputs = self._session.run(None, {self._input_name: inp})
        return np.asarray(outputs[0])
