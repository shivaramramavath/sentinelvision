"""SCRFD / InsightFace face detector adapter returning box, landmarks, score, yaw, pitch, roll."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np

from src.models.base.base_model import BaseMLModel
from src.models.base.base_predictor import BaseModelPredictor
from src.models.contracts import FaceDet


class ScrfdFaceDetector(BaseMLModel, BaseModelPredictor):
    """Detects faces and estimates 3D pose via InsightFace FaceAnalysis."""

    def __init__(
        self,
        model_dir: Path,
        pack_name: str = "buffalo_l",
        device: str = "cpu",
        det_thresh: float = 0.4,
    ) -> None:
        self._model_dir = model_dir
        self._pack_name = pack_name
        self._device = device
        self._det_thresh = det_thresh
        self._app: Any = None

    def load(self) -> None:
        from insightface.app import FaceAnalysis

        providers = (
            ["CUDAExecutionProvider", "CPUExecutionProvider"]
            if self._device == "cuda"
            else ["CPUExecutionProvider"]
        )
        self._app = FaceAnalysis(
            name=self._pack_name,
            root=str(self._model_dir),
            providers=providers,
            allowed_modules=["detection", "landmark_3d_68"],
        )
        ctx_id = 0 if self._device == "cuda" else -1
        self._app.prepare(ctx_id=ctx_id, det_thresh=self._det_thresh, det_size=(640, 640))

    def warmup(self) -> None:
        if self._app is None:
            self.load()
        dummy = np.zeros((320, 320, 3), dtype=np.uint8)
        self.detect(dummy)

    def detect(self, image: np.ndarray) -> list[FaceDet]:
        if self._app is None:
            self.load()
        faces = self._app.get(image)
        out: list[FaceDet] = []
        for f in faces:
            x1, y1, x2, y2 = [float(v) for v in f.bbox[:4]]
            kps = (
                [(float(p[0]), float(p[1])) for p in f.kps]
                if getattr(f, "kps", None) is not None
                else []
            )
            pose = getattr(f, "pose", None)
            if pose is not None and len(pose) >= 3:
                pitch, yaw, roll = float(pose[0]), float(pose[1]), float(pose[2])
            else:
                pitch, yaw, roll = 0.0, 0.0, 0.0
            out.append(
                FaceDet(
                    x1=x1,
                    y1=y1,
                    x2=x2,
                    y2=y2,
                    score=float(getattr(f, "det_score", 0.0)),
                    landmarks=kps,
                    yaw=yaw,
                    pitch=pitch,
                    roll=roll,
                )
            )
        return out

    def predict(self, payload: np.ndarray) -> list[FaceDet]:
        return self.detect(payload)

    def evaluate(self, dataset: Any) -> dict[str, float]:
        return {}

    def get_model_metadata(self) -> dict[str, Any]:
        return {
            "name": "scrfd_face",
            "pack": self._pack_name,
            "device": self._device,
            "loaded": self._app is not None,
        }
