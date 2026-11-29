"""API and loader tests for POST /fuse refusal rule and feature-order validation."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from src.app import create_app
from src.config.settings import get_settings
from src.models.classical.fusion.artifact_loader import (
    FusionArtifactLoader,
    save_fusion_artifact,
)
from src.models.classical.fusion.calibrator import select_operating_points
from src.models.classical.fusion.logistic import LogisticFusion
from src.models.classical.fusion.platt import PlattCalibrator


def test_fuse_refuses_without_active_artifact_and_scores_with_active(tmp_path: Path) -> None:
    app = create_app()
    headers = {"x-service-token": get_settings().ml_service_token.get_secret_value()}

    with TestClient(app) as client:
        app.state.fusion_bundle = None
        resp_fail = client.post(
            "/fuse",
            headers=headers,
            json={
                "mf_face": 0.8,
                "reid": 0.7,
                "temporal": 0.9,
                "camera": 0.8,
                "q_face": 0.85,
                "q_body": 0.75,
                "mf": 1,
            },
        )
        assert resp_fail.status_code == 503
        assert resp_fail.json()["error"]["code"] == "FUSION_NOT_READY"

        # Train & save an active fusion artifact.
        rng = np.random.default_rng(42)
        x = rng.uniform(0.0, 0.4, size=(160, 7)).astype(np.float32)
        y = np.zeros(160, dtype=np.int64)
        y[:60] = 1
        x[:60, 0:4] = rng.uniform(0.65, 0.95, size=(60, 4))
        x[:60, 6] = 1.0

        model = LogisticFusion(seed=42).fit(x, y)
        raw = model.predict_proba(x)
        cal = PlattCalibrator().fit(raw, y)
        probs = cal.transform(raw)
        ops = select_operating_points(probs, y, target_precision=0.90)

        out_dir = save_fusion_artifact(
            artifact_root=tmp_path / "fusion",
            version="2026-11-29-a",
            model=model,
            calibrator=cal,
            dataset_manifest_sha256="abc123",
            ece=0.02,
            brier=0.03,
            operating_points=ops,
            report_markdown="# Fusion Report",
            status="active",
        )
        bundle = FusionArtifactLoader.load_active(tmp_path / "fusion")
        assert bundle is not None
        app.state.fusion_bundle = bundle

        resp_ok = client.post(
            "/fuse",
            headers=headers,
            json={
                "mf_face": 0.85,
                "reid": 0.80,
                "temporal": 0.90,
                "camera": 0.85,
                "q_face": 0.85,
                "q_body": 0.80,
                "mf": 1,
            },
        )
        assert resp_ok.status_code == 200
        body = resp_ok.json()
        assert 0.5 <= body["probability"] <= 1.0
        assert body["version"] == "2026-11-29-a"

        models_resp = client.get("/models", headers=headers)
        assert models_resp.status_code == 200
        assert models_resp.json()["fusion"]["version"] == "2026-11-29-a"

        # Tampering feature order in meta.json must fail on load.
        meta_path = out_dir / "meta.json"
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        meta["features"] = ["reid", "mf_face"]
        meta_path.write_text(json.dumps(meta), encoding="utf-8")
        with pytest.raises(ValueError, match="feature order"):
            FusionArtifactLoader.load_dir(out_dir)
