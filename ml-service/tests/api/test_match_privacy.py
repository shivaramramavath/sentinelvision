"""Privacy & functional tests for POST /match (zero persistence)."""

from __future__ import annotations

import cv2
import numpy as np
from fastapi.testclient import TestClient

from src.app import create_app
from src.config.settings import get_settings
from src.models.contracts import FaceDet


def _encode_png(seed: int) -> bytes:
    rng = np.random.default_rng(seed)
    img = rng.integers(30, 225, size=(128, 128, 3), dtype=np.uint8)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


class _ReadOnlyVectorStore:
    def __init__(self) -> None:
        self.upserts: list = []

    def upsert(self, *args, **kwargs) -> str:
        self.upserts.append((args, kwargs))
        return "unexpected"

    def query(
        self,
        modality: str,
        vector: list[float],
        top_k: int = 10,
        namespace: str = "active",
        filter_dict: dict | None = None,
    ) -> list[dict]:
        assert namespace == "active"
        if vector[0] > 0.5:
            return [
                {
                    "id": "ref-1:face",
                    "score": 0.91,
                    "metadata": {"caseId": "case-enrolled", "referenceId": "ref-1"},
                }
            ]
        return []


def test_match_in_memory_zero_persistence() -> None:
    app = create_app()
    token = get_settings().ml_service_token.get_secret_value()
    headers = {"x-service-token": token}

    class _FaceDet:
        def load(self) -> None:
            pass

        def detect(self, img: np.ndarray) -> list[FaceDet]:
            return [
                FaceDet(
                    x1=10,
                    y1=10,
                    x2=100,
                    y2=100,
                    score=0.95,
                    landmarks=[],
                    yaw=0.0,
                    pitch=0.0,
                    roll=0.0,
                )
            ]

    class _Emb:
        def __init__(self, first_val: float) -> None:
            self._v = first_val

        def load(self) -> None:
            pass

        def embed(self, crops: np.ndarray) -> np.ndarray:
            out = []
            for _ in crops:
                vec = np.zeros(8, dtype=np.float32)
                vec[0] = self._v
                out.append(vec)
            return np.stack(out, axis=0)

    store = _ReadOnlyVectorStore()
    img_bytes = _encode_png(5)

    with TestClient(app) as client:
        app.state.vector_store = store
        reg = app.state.model_registry
        reg.register("face_detector", "s", "cpu", lambda: _FaceDet())
        reg.register("face_embedder", "s", "cpu", lambda: _Emb(0.9))
        reg.register("body_embedder", "s", "cpu", lambda: _Emb(0.2))

        res = client.post(
            "/match",
            headers=headers,
            files=[("files", ("query.png", img_bytes, "image/png"))],
        )
        assert res.status_code == 200
        body = res.json()
        assert len(body["results"]) == 1
        assert body["results"][0]["caseId"] == "case-enrolled"
        assert body["results"][0]["band"] == "high"
        assert store.upserts == []
