"""Fixed-order FusionFeatures and train/calibration pair builder."""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from pydantic import BaseModel, Field

FEATURE_ORDER: list[str] = [
    "mf_face",
    "reid",
    "temporal",
    "camera",
    "q_face",
    "q_body",
    "mf",
]


class FusionFeatures(BaseModel):
    mf_face: float
    reid: float
    temporal: float
    camera: float
    q_face: float
    q_body: float
    mf: int = Field(ge=0, le=1)

    def to_vector(self) -> np.ndarray:
        return np.array(
            [
                float(self.mf_face),
                float(self.reid),
                float(self.temporal),
                float(self.camera),
                float(self.q_face),
                float(self.q_body),
                float(self.mf),
            ],
            dtype=np.float32,
        )


def build_features(
    *,
    s_face: float,
    s_reid: float,
    s_temporal: float,
    s_camera: float,
    q_face: float,
    q_body: float,
    mf: int,
) -> FusionFeatures:
    """Build FusionFeatures ensuring masked face score = mf * s_face."""
    mask = 1 if mf else 0
    return FusionFeatures(
        mf_face=float(mask * s_face),
        reid=float(s_reid),
        temporal=float(s_temporal),
        camera=float(s_camera),
        q_face=float(q_face),
        q_body=float(q_body),
        mf=mask,
    )


@dataclass(frozen=True)
class LabelledTrackCasePair:
    track_id: str
    case_id: str
    identity_id: str
    features: FusionFeatures
    label: int  # 1 = match, 0 = non-match
    is_hard_negative: bool = False


class FusionDatasetBuilder:
    """Builds identity-disjoint (X, y) pairs with positive, hard-negative, and random pairs."""

    @staticmethod
    def assert_disjoint_identities(
        calibration_identities: set[str],
        test_identities: set[str],
    ) -> None:
        overlap = calibration_identities & test_identities
        if overlap:
            raise ValueError(
                f"Calibration identities overlap test identities: {sorted(overlap)[:5]}"
            )

    @staticmethod
    def to_arrays(pairs: list[LabelledTrackCasePair]) -> tuple[np.ndarray, np.ndarray]:
        if not pairs:
            return np.zeros((0, len(FEATURE_ORDER)), dtype=np.float32), np.zeros(0, dtype=np.int64)
        x = np.stack([p.features.to_vector() for p in pairs], axis=0)
        y = np.array([p.label for p in pairs], dtype=np.int64)
        return x, y
