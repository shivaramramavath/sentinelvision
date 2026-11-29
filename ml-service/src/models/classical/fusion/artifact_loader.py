"""Versioned fusion artifact persistence, feature-order validation, and active loader."""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path

import numpy as np
from pydantic import BaseModel

from src.models.classical.fusion.calibrator import Calibrator, OperatingPoints
from src.models.classical.fusion.features import FEATURE_ORDER, FusionFeatures
from src.models.classical.fusion.fusion_model import FusionModel


class FusionArtifact(BaseModel):
    version: str
    modelType: str = "logistic"
    status: str = "pending"
    features: list[str]
    dataset_manifest_sha256: str
    ece: float
    brier: float = 0.0
    precisionLowerBound: float = 0.0
    targetPrecision: float = 0.90
    autoThreshold: float = 1.0
    faceOnlyStrict: float = 1.0
    coverageAtAuto: float = 0.0
    calibrationN: int = 0
    targetMet: bool = False
    created_at: str


@dataclass
class LoadedFusionBundle:
    meta: FusionArtifact
    model: FusionModel
    calibrator: Calibrator

    def predict_calibrated(self, features: FusionFeatures) -> float:
        if self.meta.features != FEATURE_ORDER:
            raise ValueError(
                f"Feature order mismatch: {self.meta.features} != {FEATURE_ORDER}"
            )
        vec = features.to_vector().reshape(1, -1)
        raw_p = self.model.predict_proba(vec)
        cal_p = self.calibrator.transform(np.asarray(raw_p, dtype=np.float64))
        return float(np.clip(cal_p[0], 0.0, 1.0))


def save_fusion_artifact(
    *,
    artifact_root: Path,
    version: str,
    model: FusionModel,
    calibrator: Calibrator,
    dataset_manifest_sha256: str,
    ece: float,
    brier: float,
    operating_points: OperatingPoints,
    report_markdown: str,
    status: str = "pending",
) -> Path:
    out_dir = artifact_root / version
    out_dir.mkdir(parents=True, exist_ok=True)
    model.save(out_dir / "model.joblib")
    calibrator.save(out_dir / "calibrator.joblib")

    meta = FusionArtifact(
        version=version,
        modelType=model.model_type,
        status=status,
        features=list(FEATURE_ORDER),
        dataset_manifest_sha256=dataset_manifest_sha256,
        ece=round(ece, 6),
        brier=round(brier, 6),
        precisionLowerBound=operating_points.precisionLowerBound,
        targetPrecision=operating_points.targetPrecision,
        autoThreshold=operating_points.autoThreshold,
        faceOnlyStrict=operating_points.faceOnlyStrict,
        coverageAtAuto=operating_points.coverageAtAuto,
        calibrationN=operating_points.calibrationN,
        targetMet=operating_points.targetMet,
        created_at=datetime.now(UTC).isoformat(),
    )
    (out_dir / "meta.json").write_text(meta.model_dump_json(indent=2), encoding="utf-8")
    (out_dir / "report.md").write_text(report_markdown, encoding="utf-8")
    return out_dir


class FusionArtifactLoader:
    """Loads immutable fusion artifacts and refuses mismatched feature orders."""

    @staticmethod
    def load_dir(artifact_dir: Path) -> LoadedFusionBundle:
        meta_path = artifact_dir / "meta.json"
        if not meta_path.exists():
            raise FileNotFoundError(f"Fusion meta.json missing at {meta_path}")
        meta = FusionArtifact.model_validate_json(meta_path.read_text(encoding="utf-8"))
        if meta.features != FEATURE_ORDER:
            raise ValueError(
                f"Fusion artifact '{meta.version}' feature order {meta.features} != {FEATURE_ORDER}"
            )
        model = FusionModel.load(artifact_dir / "model.joblib")
        calibrator = Calibrator.load(artifact_dir / "calibrator.joblib")
        return LoadedFusionBundle(meta=meta, model=model, calibrator=calibrator)

    @classmethod
    def load_active(cls, fusion_root: Path) -> LoadedFusionBundle | None:
        if not fusion_root.exists():
            return None
        for sub in sorted(fusion_root.iterdir()):
            meta_file = sub / "meta.json"
            if not sub.is_dir() or not meta_file.exists():
                continue
            raw = json.loads(meta_file.read_text(encoding="utf-8"))
            if raw.get("status") == "active":
                return cls.load_dir(sub)
        return None
