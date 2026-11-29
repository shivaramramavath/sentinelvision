"""API tests for POST /detect and POST /quality."""

from __future__ import annotations

import cv2
import numpy as np
from fastapi.testclient import TestClient

from src.app import create_app
from src.config.settings import get_settings
from src.models.contracts import Box, FaceDet


def _encode_png(img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


class _StubPersonDetector:
    def load(self) -> None:
        pass

    def predict(self, img: np.ndarray) -> list[Box]:
        return [Box(x1=10.0, y1=10.0, x2=90.0, y2=200.0, score=0.91)]


class _StubFaceDetector:
    def load(self) -> None:
        pass

    def predict(self, img: np.ndarray) -> list[FaceDet]:
        return [
            FaceDet(
                x1=30.0,
                y1=15.0,
                x2=70.0,
                y2=55.0,
                score=0.94,
                landmarks=[(40.0, 30.0), (60.0, 30.0)],
                yaw=5.0,
                pitch=1.0,
                roll=0.0,
            )
        ]


def test_quality_endpoint_rejects_blurred_face() -> None:
    app = create_app()
    token = get_settings().ml_service_token.get_secret_value()
    client = TestClient(app)

    # Flat/blurred face crop
    blurred = np.full((96, 96, 3), 120, dtype=np.uint8)
    res = client.post(
        "/quality",
        headers={"x-service-token": token},
        data={"kind": "face", "yaw": "5.0", "score": "0.9"},
        files={"file": ("blur.png", _encode_png(blurred), "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["passed"] is False
    assert "blur" in body["reasons"]


def test_detect_endpoint_returns_persons_and_faces() -> None:
    app = create_app()
    app.state.model_registry.register(
        name="yolo_person",
        version="stub",
        device="cpu",
        loader=lambda: _StubPersonDetector(),  # type: ignore[arg-type, return-value]
    )
    app.state.model_registry.register(
        name="scrfd_face",
        version="stub",
        device="cpu",
        loader=lambda: _StubFaceDetector(),  # type: ignore[arg-type, return-value]
    )

    token = get_settings().ml_service_token.get_secret_value()
    client = TestClient(app)
    img = np.zeros((240, 320, 3), dtype=np.uint8)

    res = client.post(
        "/detect",
        headers={"x-service-token": token},
        files={"file": ("frame.png", _encode_png(img), "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert len(body["persons"]) == 1
    assert len(body["faces"]) == 1
    assert body["inference_ms"] >= 0.0
