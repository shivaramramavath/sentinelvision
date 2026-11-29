"""YOLOv8 person detector adapter (person class 0 only)."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np

from src.models.base.base_model import BaseMLModel
from src.models.base.base_predictor import BaseModelPredictor
from src.models.contracts import Box


class YoloPersonDetector(BaseMLModel, BaseModelPredictor):
    """Detects persons (COCO class 0) using Ultralytics YOLO."""

    def __init__(
        self,
        model_dir: Path,
        weights_name: str = "yolov8n.pt",
        device: str = "cpu",
        conf_threshold: float = 0.25,
    ) -> None:
        self._weights_path = model_dir / weights_name
        self._device = device
        self._conf = conf_threshold
        self._model: Any = None

    def load(self) -> None:
        from ultralytics import YOLO

        source = str(self._weights_path) if self._weights_path.exists() else self._weights_path.name
        self._model = YOLO(source)

    def warmup(self) -> None:
        if self._model is None:
            self.load()
        dummy = np.zeros((320, 320, 3), dtype=np.uint8)
        self.detect(dummy)

    def detect(self, image: np.ndarray) -> list[Box]:
        if self._model is None:
            self.load()
        import torch

        with torch.inference_mode():
            results = self._model.predict(
                image,
                classes=[0],
                conf=self._conf,
                device=self._device,
                verbose=False,
            )

        boxes: list[Box] = []
        for res in results:
            if res.boxes is None:
                continue
            xyxy = res.boxes.xyxy.cpu().numpy()
            confs = res.boxes.conf.cpu().numpy()
            for (x1, y1, x2, y2), score in zip(xyxy, confs, strict=False):
                boxes.append(
                    Box(
                        x1=float(x1),
                        y1=float(y1),
                        x2=float(x2),
                        y2=float(y2),
                        score=float(score),
                    )
                )
        return boxes

    def predict(self, payload: np.ndarray) -> list[Box]:
        return self.detect(payload)

    def evaluate(self, dataset: Any) -> dict[str, float]:
        return {}

    def get_model_metadata(self) -> dict[str, Any]:
        return {
            "name": "yolo_person",
            "weights": str(self._weights_path),
            "device": self._device,
            "loaded": self._model is not None,
        }
