"""OSNet person ReID body embedder adapter (256x128 input, L2-normalised)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import cv2
import numpy as np

from src.models.arcface import l2_normalize
from src.models.base.base_model import BaseMLModel
from src.models.base.base_predictor import BaseModelPredictor

_IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32)
_IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32)


class OsNetEmbedder(BaseMLModel, BaseModelPredictor):
    """512-d OSNet ReID embedder expecting BGR body crops resized to 256x128 (HxW)."""

    def __init__(
        self,
        model_dir: Path,
        expected_dim: int = 512,
        model_version: str = "osnet-x1-0@1",
        weights_name: str = "osnet_x1_0.onnx",
        device: str = "cpu",
        fp16: bool = False,
    ) -> None:
        self._weights_path = model_dir / weights_name
        self._expected_dim = expected_dim
        self.model_version = model_version
        self._device = device
        self._fp16 = fp16 and device == "cuda"
        self.embedding_dim = expected_dim
        self.embedding_version = f"{model_version}:{expected_dim}"
        self._session: Any = None
        self._input_name: str = "input"

    def load(self) -> None:
        import onnxruntime as ort

        if not self._weights_path.exists():
            raise FileNotFoundError(
                f"OSNet ONNX weights not found at {self._weights_path}"
            )
        providers = (
            ["CUDAExecutionProvider", "CPUExecutionProvider"]
            if self._device == "cuda"
            else ["CPUExecutionProvider"]
        )
        self._session = ort.InferenceSession(str(self._weights_path), providers=providers)
        self._input_name = self._session.get_inputs()[0].name
        out_shape = self._session.get_outputs()[0].shape
        if out_shape and isinstance(out_shape[-1], int):
            self.embedding_dim = int(out_shape[-1])
        if self.embedding_dim != self._expected_dim:
            raise ValueError(
                f"OSNet dim {self.embedding_dim} != expected EMBEDDING_DIM {self._expected_dim}"
            )
        self.embedding_version = f"{self.model_version}:{self.embedding_dim}"

    def _preprocess(self, body_crops: np.ndarray) -> np.ndarray:
        if body_crops.ndim == 3:
            body_crops = np.expand_dims(body_crops, axis=0)
        tensors = []
        for crop in body_crops:
            rgb = cv2.cvtColor(crop, cv2.COLOR_BGR2RGB)
            resized = cv2.resize(rgb, (128, 256), interpolation=cv2.INTER_LINEAR)
            normed = (resized.astype(np.float32) / 255.0 - _IMAGENET_MEAN) / _IMAGENET_STD
            tensors.append(np.transpose(normed, (2, 0, 1)))
        batch = np.stack(tensors, axis=0).astype(np.float32)
        return batch

    def embed(self, body_crops: np.ndarray) -> np.ndarray:
        if self._session is None:
            self.load()
        batch = self._preprocess(body_crops)
        outputs = self._session.run(None, {self._input_name: batch})
        vecs = np.asarray(outputs[0], dtype=np.float32).reshape(batch.shape[0], self.embedding_dim)
        return l2_normalize(vecs)

    def predict(self, payload: np.ndarray) -> np.ndarray:
        return self.embed(payload)

    def evaluate(self, dataset: Any) -> dict[str, float]:
        return {}

    def get_model_metadata(self) -> dict[str, Any]:
        return {
            "name": "osnet",
            "version": self.model_version,
            "embeddingVersion": self.embedding_version,
            "embeddingDim": self.embedding_dim,
            "device": self._device,
            "loaded": self._session is not None,
        }
