"""Lazy registration of Phase 33 detection and pose adapters in ModelRegistry."""

from __future__ import annotations

from src.config.settings import Settings
from src.models.arcface import ArcFaceEmbedder
from src.models.osnet import OsNetEmbedder
from src.models.pose import PoseEstimator
from src.models.registry.model_registry import ModelRegistry
from src.models.scrfd_face import ScrfdFaceDetector
from src.models.yolo_person import YoloPersonDetector


def register_default_models(registry: ModelRegistry, settings: Settings) -> None:
    """Register person, face, pose, and embedder models lazily."""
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
    registry.register(
        name="arcface",
        version=settings.arcface_model_version,
        device=settings.device,
        loader=lambda: ArcFaceEmbedder(
            model_dir=settings.model_dir,
            expected_dim=settings.embedding_dim,
            model_version=settings.arcface_model_version,
            device=settings.device,
            fp16=settings.fp16,
        ),
    )
    registry.register(
        name="osnet",
        version=settings.osnet_model_version,
        device=settings.device,
        loader=lambda: OsNetEmbedder(
            model_dir=settings.model_dir,
            expected_dim=settings.embedding_dim,
            model_version=settings.osnet_model_version,
            device=settings.device,
            fp16=settings.fp16,
        ),
    )
