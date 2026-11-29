"""API tests for POST /trail/upsert, DELETE /trail, and POST /compare."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from src.app import create_app
from src.config.settings import get_settings
from src.models.contracts import Box, FaceDet


def _encode_png(img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def _solid_img(seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    return rng.integers(30, 225, size=(128, 128, 3), dtype=np.uint8)


class _FakeVectorStore:
    def __init__(self) -> None:
        self.upserts: list[tuple[str, str, str, dict]] = []
        self.deleted_refs: list[tuple[str, str]] = []
        self.deleted_cases: list[tuple[str, str]] = []

    def upsert(
        self,
        modality: str,
        reference_id: str,
        vector: list[float],
        metadata: dict,
        namespace: str = "active",
    ) -> str:
        self.upserts.append((namespace, modality, reference_id, metadata))
        return f"{reference_id}:{modality}"

    def query(
        self,
        modality: str,
        vector: list[float],
        top_k: int = 10,
        namespace: str = "active",
        filter_dict: dict | None = None,
    ) -> list:
        return []

    def delete_by_reference(self, reference_id: str, namespace: str = "active") -> None:
        self.deleted_refs.append((reference_id, namespace))

    def delete_by_case(self, case_id: str, namespace: str = "active") -> None:
        self.deleted_cases.append((case_id, namespace))


def _wire_stubs(app) -> _FakeVectorStore:
    class _Person:
        def load(self) -> None:
            pass

        def predict(self, img: np.ndarray) -> list[Box]:
            return [Box(x1=5, y1=5, x2=120, y2=120, score=0.95)]

    class _FaceDet:
        def load(self) -> None:
            pass

        def detect(self, img: np.ndarray) -> list[FaceDet]:
            return [
                FaceDet(
                    x1=20,
                    y1=10,
                    x2=90,
                    y2=80,
                    score=0.96,
                    landmarks=[],
                    yaw=0.0,
                    pitch=0.0,
                    roll=0.0,
                )
            ]

    class _Embedder:
        def __init__(self, version: str) -> None:
            self.embedding_version = version

        def load(self) -> None:
            pass

        def embed(self, crops: np.ndarray) -> np.ndarray:
            out = []
            for crop in crops:
                mean_val = float(np.mean(crop)) / 255.0
                vec = np.zeros(8, dtype=np.float32)
                vec[0] = mean_val
                vec[1] = 1.0 - mean_val
                norm = float(np.linalg.norm(vec)) or 1.0
                out.append(vec / norm)
            return np.stack(out, axis=0)

    store = _FakeVectorStore()
    app.state.vector_store = store
    app.state.trail_store = None
    reg = app.state.model_registry
    reg.register("person_detector", "s", "cpu", lambda: _Person())
    reg.register("face_detector", "s", "cpu", lambda: _FaceDet())
    reg.register("face_embedder", "s", "cpu", lambda: _Embedder("face-v1"))
    reg.register("body_embedder", "s", "cpu", lambda: _Embedder("reid-v1"))
    return store


def test_trail_upsert_and_delete() -> None:
    app = create_app()
    token = get_settings().ml_service_token.get_secret_value()
    headers = {"x-service-token": token}
    img = _solid_img(1)

    with TestClient(app) as client:
        store = _wire_stubs(app)
        with patch("src.api.routes.trail._fetch_image", new=AsyncMock(return_value=img)):
            resp = client.post(
                "/trail/upsert",
                headers=headers,
                json={
                    "sightingId": "s-10",
                    "caseId": "c-10",
                    "cameraId": "cam-1",
                    "ts": 1700000000000,
                    "images": {
                        "face": "http://localhost:9000/face.png",
                        "reid": "http://localhost:9000/reid.png",
                    },
                },
            )
        assert resp.status_code == 200
        assert resp.json()["vectorIds"] == ["s-10:face", "s-10:reid"]
        assert len(store.upserts) == 2
        assert all(ns == "trail" for ns, _, _, _ in store.upserts)

        del_s = client.delete("/trail", headers=headers, params={"sightingId": "s-10"})
        assert del_s.status_code == 200
        assert ("s-10", "trail") in store.deleted_refs

        del_c = client.delete("/trail", headers=headers, params={"caseId": "c-10"})
        assert del_c.status_code == 200
        assert ("c-10", "trail") in store.deleted_cases

        bad_del = client.delete("/trail", headers=headers)
        assert bad_del.status_code == 400


def test_compare_multipart_and_symmetry() -> None:
    app = create_app()
    token = get_settings().ml_service_token.get_secret_value()
    headers = {"x-service-token": token}
    img_a = _encode_png(_solid_img(10))
    img_b = _encode_png(_solid_img(20))

    with TestClient(app) as client:
        _wire_stubs(app)
        unauth = client.post(
            "/compare",
            files={
                "file_a": ("a.png", img_a, "image/png"),
                "file_b": ("b.png", img_a, "image/png"),
            },
        )
        assert unauth.status_code == 401

        same = client.post(
            "/compare",
            headers=headers,
            files={
                "file_a": ("a.png", img_a, "image/png"),
                "file_b": ("b.png", img_a, "image/png"),
            },
        )
        assert same.status_code == 200
        same_body = same.json()
        assert same_body["face_sim"] == pytest.approx(1.0, abs=1e-4)
        assert same_body["reid_sim"] == pytest.approx(1.0, abs=1e-4)
        assert same_body["note"] == "Face and body match"

        ab = client.post(
            "/compare",
            headers=headers,
            files={
                "file_a": ("a.png", img_a, "image/png"),
                "file_b": ("b.png", img_b, "image/png"),
            },
        ).json()
        ba = client.post(
            "/compare",
            headers=headers,
            files={
                "file_a": ("b.png", img_b, "image/png"),
                "file_b": ("a.png", img_a, "image/png"),
            },
        ).json()
        assert ab["face_sim"] == pytest.approx(ba["face_sim"], abs=1e-6)
        assert ab["reid_sim"] == pytest.approx(ba["reid_sim"], abs=1e-6)
