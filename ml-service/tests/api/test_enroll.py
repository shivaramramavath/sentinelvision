"""API tests for /enroll, /enroll/check, SSRF protection, and vector cleanup."""

from __future__ import annotations

from unittest.mock import patch

import cv2
import numpy as np
from fastapi.testclient import TestClient

from src.app import create_app
from src.config.settings import get_settings
from src.models.contracts import Box, FaceDet, PoseResult


def _encode_png(img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def _textured_img() -> np.ndarray:
    rng = np.random.default_rng(7)
    img = rng.integers(30, 225, size=(240, 240, 3), dtype=np.uint8)
    img[::2, ::2] = 250
    img[1::2, 1::2] = 10
    return img


class _FakeStore:
    def __init__(self) -> None:
        self.upserts: list[tuple[str, str, dict]] = []
        self.deleted_cases: list[str] = []

    def upsert(
        self,
        modality: str,
        reference_id: str,
        vector: list[float],
        metadata: dict,
        namespace: str = "active",
    ) -> str:
        self.upserts.append((modality, reference_id, metadata))
        return f"{reference_id}:{modality}"

    def delete_by_case(self, case_id: str, namespace: str = "active") -> None:
        self.deleted_cases.append(case_id)

    def delete_by_reference(self, reference_id: str, namespace: str = "active") -> None:
        pass


def _wire_stubs(app, with_face: bool = True):
    class _Person:
        def load(self) -> None:
            pass

        def predict(self, img: np.ndarray) -> list[Box]:
            return [Box(x1=20, y1=20, x2=200, y2=220, score=0.92)]

    class _Face:
        def load(self) -> None:
            pass

        def predict(self, img: np.ndarray) -> list[FaceDet]:
            if not with_face:
                return []
            return [
                FaceDet(
                    x1=60,
                    y1=30,
                    x2=150,
                    y2=120,
                    score=0.95,
                    landmarks=[(80, 60), (120, 60), (100, 80), (85, 100), (115, 100)],
                    yaw=5.0,
                    pitch=0.0,
                    roll=0.0,
                )
            ]

    class _Pose:
        def load(self) -> None:
            pass

        def predict(self, crop: np.ndarray) -> PoseResult:
            return PoseResult(
                has_head=True,
                has_torso=True,
                has_legs=True,
                present_regions=["head", "torso", "legs"],
                keypoints=[],
            )

    class _Emb:
        embedding_version = "stub@1:512"

        def load(self) -> None:
            pass

        def predict(self, arr: np.ndarray) -> np.ndarray:
            v = np.zeros((1, 512), dtype=np.float32)
            v[0, 0] = 1.0
            return v

    reg = app.state.model_registry
    reg.register("yolo_person", "s", "cpu", lambda: _Person())
    reg.register("scrfd_face", "s", "cpu", lambda: _Face())
    reg.register("yolo_pose", "s", "cpu", lambda: _Pose())
    reg.register("arcface", "s", "cpu", lambda: _Emb())
    reg.register("osnet", "s", "cpu", lambda: _Emb())


def test_enroll_blocks_non_allowlisted_host() -> None:
    app = create_app()
    store = _FakeStore()
    app.state.vector_store = store
    _wire_stubs(app)
    token = get_settings().ml_service_token.get_secret_value()
    client = TestClient(app)

    res = client.post(
        "/enroll",
        headers={"x-service-token": token},
        json={
            "caseId": "c1",
            "referenceId": "r1",
            "imageUrl": "http://169.254.169.254/latest/meta-data",
            "source": "uploaded",
        },
    )
    assert res.status_code == 400
    assert res.json()["error"]["code"] == "SSRF_BLOCKED_HOST"


def test_enroll_and_check_share_analyse_and_handle_body_only() -> None:
    app = create_app()
    store = _FakeStore()
    app.state.vector_store = store
    _wire_stubs(app, with_face=False)
    token = get_settings().ml_service_token.get_secret_value()
    client = TestClient(app)

    img_bytes = _encode_png(_textured_img())

    # 1. /enroll/check writes nothing and returns limited
    check_res = client.post(
        "/enroll/check",
        headers={"x-service-token": token},
        files={"file": ("body.png", img_bytes, "image/png")},
    )
    assert check_res.status_code == 200
    assert check_res.json()["verdict"] == "limited"
    assert check_res.json()["modalities"] == ["reid"]
    assert len(store.upserts) == 0

    # 2. /enroll with same image enrolls body vector only
    with patch("src.prediction.services.enroll.fetch_image_bytes", return_value=img_bytes):
        enroll_res = client.post(
            "/enroll",
            headers={"x-service-token": token},
            json={
                "caseId": "c1",
                "referenceId": "r1",
                "imageUrl": "https://res.cloudinary.com/demo/image/upload/sample.jpg",
                "source": "uploaded",
            },
        )
    assert enroll_res.status_code == 200
    body = enroll_res.json()
    assert body["status"] == "enrolled"
    assert body["modalities"] == ["reid"]
    assert body["vectorIds"] == ["r1:reid"]
    assert len(store.upserts) == 1
