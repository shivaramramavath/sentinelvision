"""Body pose estimator adapter using Ultralytics YOLO-Pose."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np

from src.models.base.base_model import BaseMLModel
from src.models.base.base_predictor import BaseModelPredictor
from src.models.contracts import PoseResult

# COCO 17-keypoint index groups
_HEAD_INDICES = (0, 1, 2, 3, 4)
_TORSO_INDICES = (5, 6, 11, 12)
_LEGS_INDICES = (13, 14, 15, 16)


class PoseEstimator(BaseMLModel, BaseModelPredictor):
    """Estimates body keypoints and summarizes head/torso/legs completeness."""

    def __init__(
        self,
        model_dir: Path,
        weights_name: str = "yolov8n-pose.pt",
        device: str = "cpu",
        kp_conf_threshold: float = 0.3,
    ) -> None:
        self._weights_path = model_dir / weights_name
        self._device = device
        self._kp_conf = kp_conf_threshold
        self._model: Any = None

    def load(self) -> None:
        from ultralytics import YOLO

        source = str(self._weights_path) if self._weights_path.exists() else self._weights_path.name
        self._model = YOLO(source)

    def warmup(self) -> None:
        if self._model is None:
            self.load()
        dummy = np.zeros((256, 128, 3), dtype=np.uint8)
        self.estimate(dummy)

    def estimate(self, crop: np.ndarray) -> PoseResult:
        if self._model is None:
            self.load()
        import torch

        with torch.inference_mode():
            results = self._model.predict(crop, device=self._device, verbose=False)

        kps_out: list[tuple[float, float, float]] = []
        for res in results:
            if res.keypoints is None or res.keypoints.data is None or len(res.keypoints.data) == 0:
                continue
            pts = res.keypoints.data[0].cpu().numpy()
            kps_out = [(float(x), float(y), float(c)) for x, y, c in pts]
            break

        def _has_region(indices: tuple[int, ...]) -> bool:
            return any(
                idx < len(kps_out) and kps_out[idx][2] >= self._kp_conf
                for idx in indices
            )

        has_head = _has_region(_HEAD_INDICES)
        has_torso = _has_region(_TORSO_INDICES)
        has_legs = _has_region(_LEGS_INDICES)

        present: list[str] = []
        if has_head:
            present.append("head")
        if has_torso:
            present.append("torso")
        if has_legs:
            present.append("legs")

        return PoseResult(
            has_head=has_head,
            has_torso=has_torso,
            has_legs=has_legs,
            present_regions=present,
            keypoints=kps_out,
        )

    def predict(self, payload: np.ndarray) -> PoseResult:
        return self.estimate(payload)

    def evaluate(self, dataset: Any) -> dict[str, float]:
        return {}

    def get_model_metadata(self) -> dict[str, Any]:
        return {
            "name": "yolo_pose",
            "weights": str(self._weights_path),
            "device": self._device,
            "loaded": self._model is not None,
        }
