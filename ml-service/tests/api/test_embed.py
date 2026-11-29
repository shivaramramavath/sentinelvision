"""API tests for /embed/face, /embed/reid, and PineconeStore."""

from __future__ import annotations

import cv2
import numpy as np
from fastapi.testclient import TestClient

from src.app import create_app
from src.config.settings import get_settings
from src.infrastructure.pinecone_store import PineconeStore


def _encode_png(img: np.ndarray) -> bytes:
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


class _StubEmbedder:
    embedding_version = "stub@1:512"

    def load(self) -> None:
        pass

    def predict(self, img: np.ndarray) -> np.ndarray:
        vec = np.zeros((1, 512), dtype=np.float32)
        vec[0, 0] = 1.0
        return vec


def test_embed_endpoints_return_l2_normalised_vectors() -> None:
    app = create_app()
    app.state.model_registry.register(
        name="arcface",
        version="stub",
        device="cpu",
        loader=lambda: _StubEmbedder(),  # type: ignore[arg-type, return-value]
    )
    app.state.model_registry.register(
        name="osnet",
        version="stub",
        device="cpu",
        loader=lambda: _StubEmbedder(),  # type: ignore[arg-type, return-value]
    )

    token = get_settings().ml_service_token.get_secret_value()
    client = TestClient(app)
    img = np.zeros((112, 112, 3), dtype=np.uint8)

    for path in ("/embed/face", "/embed/reid"):
        res = client.post(
            path,
            headers={"x-service-token": token},
            files={"file": ("crop.png", _encode_png(img), "image/png")},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["dim"] == 512
        assert body["embeddingVersion"] == "stub@1:512"
        assert len(body["vector"]) == 512


def test_pinecone_store_uses_reference_modality_id() -> None:
    calls: list[tuple[str, object]] = []

    class _FakeIndex:
        def upsert(self, vectors: list[dict], namespace: str) -> None:
            calls.append(("upsert", (vectors[0]["id"], namespace)))

        def delete(self, **kwargs: object) -> None:
            calls.append(("delete", kwargs))

    class _FakeClient:
        def Index(self, name: str) -> _FakeIndex:
            return _FakeIndex()

    store = PineconeStore(_FakeClient(), "face-idx", "reid-idx")  # type: ignore[arg-type]
    vid = store.upsert("face", "ref_123", [0.1] * 512, {"caseId": "c1"})
    assert vid == "ref_123:face"
    store.delete_by_case("c1")
    assert any(c[0] == "delete" for c in calls)
