"""Detector data contracts and protocols."""

from __future__ import annotations

from typing import Protocol

import numpy as np
from pydantic import BaseModel


class Box(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float
    score: float


class FaceDet(Box):
    landmarks: list[tuple[float, float]]
    yaw: float
    pitch: float
    roll: float


class PoseResult(BaseModel):
    has_head: bool
    has_torso: bool
    has_legs: bool
    present_regions: list[str]
    keypoints: list[tuple[float, float, float]]


class IPersonDetector(Protocol):
    def detect(self, image: np.ndarray) -> list[Box]: ...


class IFaceDetector(Protocol):
    def detect(self, image: np.ndarray) -> list[FaceDet]: ...


class IPoseEstimator(Protocol):
    def estimate(self, crop: np.ndarray) -> PoseResult: ...


class IFaceEmbedder(Protocol):
    embedding_dim: int
    model_version: str
    embedding_version: str

    def embed(self, aligned_faces: np.ndarray) -> np.ndarray: ...


class IBodyEmbedder(Protocol):
    embedding_dim: int
    model_version: str
    embedding_version: str

    def embed(self, body_crops: np.ndarray) -> np.ndarray: ...
