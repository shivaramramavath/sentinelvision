"""Lazy registration of Phase 33 detection and pose adapters in ModelRegistry."""

from __future__ import annotations

from src.config.settings import Settings
from src.models.pose import PoseEstimator
from src.models.registry.model_registry import ModelRegistry
from src.models.scrfd_face import ScrfdFaceDetector
from src.models.yolo_person import YoloPersonDetector


def register_default_models(registry: ModelRegistry, settings: Settings) -> None:
    """Register person, face, and pose detectors lazily without loading weights at startup."""
    registry.register(
        name="yolo_person",
        version="yolov8n",
        device=settings.device,
        loader=lambda: YoloPersonDetector(
            model_dir=settings.model_dir,
            device=settings.device,
        ),
    )
    registry.register(
        name="scrfd_face",
        version="buffalo_l",
        device=settings.device,
        loader=lambda: ScrfdFaceDetector(
            model_dir=settings.model_dir,
            device=settings.device,
        ),
    )
    registry.register(
        name="yolo_pose",
        version="yolov8n-pose",
        device=settings.device,
        loader=lambda: PoseEstimator(
            model_dir=settings.model_dir,
            device=settings.device,
        ),
    )
