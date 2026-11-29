"""PyTorch inference backend with optional FP16 execution."""

from __future__ import annotations

from typing import Any

import numpy as np

from src.inference.perf.backends import BaseBackendPredictor


class TorchBackend(BaseBackendPredictor):
    backend_name = "torch"

    def __init__(self, *, model: Any, device: str = "cpu", fp16: bool = False) -> None:
        super().__init__(fp16=fp16)
        self._model = model
        self._device = device

    def _load_impl(self) -> None:
        if hasattr(self._model, "load"):
            self._model.load()
        if hasattr(self._model, "eval"):
            self._model.eval()
        if hasattr(self._model, "to"):
            self._model.to(self._device)
        if self.fp16 and self._device != "cpu" and hasattr(self._model, "half"):
            self._model.half()

    def _infer_impl(self, batch: np.ndarray) -> np.ndarray:
        if hasattr(self._model, "embed"):
            return np.asarray(self._model.embed(batch))
        if hasattr(self._model, "predict"):
            return np.asarray(self._model.predict(batch))
        import torch

        tensor = torch.from_numpy(batch).to(self._device)
        if self.fp16 and self._device != "cpu":
            tensor = tensor.half()
        with torch.no_grad():
            out = self._model(tensor)
        return out.detach().cpu().numpy()
