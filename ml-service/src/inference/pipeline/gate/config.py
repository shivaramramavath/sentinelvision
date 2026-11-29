"""Typed GateConfig loaded from config/gate.yaml with Phase 11 defaults."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

import yaml
from pydantic import BaseModel, Field


class FaceGateConfig(BaseModel):
    min_side_px: int = 40
    preferred_side_px: int = 80
    max_abs_yaw_deg: float = 45.0
    min_laplacian_var: float = 60.0
    min_det_score: float = 0.6
    min_occlusion_score: float = 0.35


class BodyGateConfig(BaseModel):
    min_height_px: int = 96
    min_person_score: float = 0.40
    require_keypoints: list[str] = Field(default_factory=lambda: ["head", "torso", "legs"])
    min_laplacian_var: float = 40.0
    min_occlusion_score: float = 0.30


class GateConfig(BaseModel):
    face: FaceGateConfig = Field(default_factory=FaceGateConfig)
    body: BodyGateConfig = Field(default_factory=BodyGateConfig)


@lru_cache
def load_gate_config(path: Path | None = None) -> GateConfig:
    target = path or Path(__file__).resolve().parents[4] / "config" / "gate.yaml"
    if not target.exists():
        return GateConfig()
    with target.open("r", encoding="utf-8") as fh:
        raw = yaml.safe_load(fh) or {}
    return GateConfig.model_validate(raw)
