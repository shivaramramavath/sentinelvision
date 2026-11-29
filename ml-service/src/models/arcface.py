"""ArcFace face embedder adapter (112x112 aligned, flip TTA, L2-normalised)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import cv2
import numpy as np

from src.models.base.base_model import BaseMLModel
from src.models.base.base_predictor import BaseModelPredictor


def align_face_112(
    image: np.ndarray,
    landmarks: list[tuple[float, float]] | None = None,
) -> np.ndarray:
    """Align a face image to 112x112 using 5 landmarks when available."""
    if landmarks and len(landmarks) >= 5:
        try:
            from insightface.utils import face_align

            kps = np.array(landmarks[:5], dtype=np.float32)
            return face_align.norm_crop(image, landmark=kps, image_size=112)
        except Exception:
            pass
    return cv2.resize(image, (112, 112), interpolation=cv2.INTER_LINEAR)


def l2_normalize(vectors: np.ndarray) -> np.ndarray:
    norms = np.linalg.norm(vectors, axis=1, keepdims=True)
    norms = np.maximum(norms, 1e-12)
    return (vectors / norms).astype(np.float32)


class ArcFaceEmbedder(BaseMLModel, BaseModelPredictor):
    """512-d ArcFace embedder with horizontal-flip test-time augmentation."""

    def __init__(
        self,
        model_dir: Path,
        expected_dim: int = 512,
        model_version: str = "arcface-w600k-r50@1",
        pack_name: str = "buffalo_l",
        device: str = "cpu",
        fp16: bool = False,
    ) -> None:
        self._model_dir = model_dir
        self._expected_dim = expected_dim
        self.model_version = model_version
        self._pack_name = pack_name
        self._device = device
        self._fp16 = fp16 and device == "cuda"
        self.embedding_dim = expected_dim
        self.embedding_version = f"{model_version}:{expected_dim}"
        self._rec_model: Any = None

    def load(self) -> None:
        from insightface.app import FaceAnalysis

        providers = (
            ["CUDAExecutionProvider", "CPUExecutionProvider"]
            if self._device == "cuda"
            else ["CPUExecutionProvider"]
        )
        app = FaceAnalysis(
            name=self._pack_name,
            root=str(self._model_dir),
            providers=providers,
            allowed_modules=["recognition"],
        )
        ctx_id = 0 if self._device == "cuda" else -1
        app.prepare(ctx_id=ctx_id)
        rec = app.models.get("recognition")
        if rec is None:
            raise RuntimeError("InsightFace recognition model not found in pack")

        out_shape = getattr(rec, "output_shape", None)
        if out_shape and len(out_shape) >= 2 and isinstance(out_shape[-1], int):
            self.embedding_dim = int(out_shape[-1])
        if self.embedding_dim != self._expected_dim:
            raise ValueError(
                f"ArcFace dim {self.embedding_dim} != expected EMBEDDING_DIM {self._expected_dim}"
            )
        self.embedding_version = f"{self.model_version}:{self.embedding_dim}"
        self._rec_model = rec

    def _run_batch(self, batch: np.ndarray) -> np.ndarray:
        if self._rec_model is None:
            self.load()
        # Support both single (112,112,3) and batch (N,112,112,3)
        if batch.ndim == 3:
            batch = np.expand_dims(batch, axis=0)
        imgs = [
            cv2.resize(img, (112, 112), interpolation=cv2.INTER_LINEAR)
            if img.shape[:2] != (112, 112)
            else img
            for img in batch
        ]
        if self._fp16:
            imgs = [img.astype(np.float16).astype(np.uint8) for img in imgs]
        feats = self._rec_model.get_feat(imgs)
        return np.asarray(feats, dtype=np.float32).reshape(len(imgs), self.embedding_dim)

    def embed(self, aligned_faces: np.ndarray) -> np.ndarray:
        """Compute L2-normalised embeddings with horizontal-flip TTA."""
        if aligned_faces.ndim == 3:
            aligned_faces = np.expand_dims(aligned_faces, axis=0)
        flipped = aligned_faces[:, :, ::-1, :].copy()
        emb_orig = self._run_batch(aligned_faces)
        emb_flip = self._run_batch(flipped)
        return l2_normalize((emb_orig + emb_flip) * 0.5)

    def predict(self, payload: np.ndarray) -> np.ndarray:
        return self.embed(payload)

    def evaluate(self, dataset: Any) -> dict[str, float]:
        return {}

    def get_model_metadata(self) -> dict[str, Any]:
        return {
            "name": "arcface",
            "version": self.model_version,
            "embeddingVersion": self.embedding_version,
            "embeddingDim": self.embedding_dim,
            "device": self._device,
            "loaded": self._rec_model is not None,
        }
