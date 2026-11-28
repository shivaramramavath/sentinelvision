from __future__ import annotations

from fastapi.testclient import TestClient

from src.app import create_app
from src.core.metrics import FRAMES_TOTAL, PIPELINE_STAGE_DURATION


def test_ml_metrics_endpoint() -> None:
    FRAMES_TOTAL.labels(camera="cam-01", outcome="accepted").inc()
    PIPELINE_STAGE_DURATION.labels(stage="detect").observe(0.015)

    app = create_app()
    client = TestClient(app)
    resp = client.get("/metrics")
    assert resp.status_code == 200
    body = resp.text
    assert "frames_total" in body
    assert "pipeline_stage_duration_seconds" in body
