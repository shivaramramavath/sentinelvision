"""Tests for lazy ModelRegistry and GET /models route."""

from typing import Any

from fastapi.testclient import TestClient

from src.app import create_app
from src.config.settings import get_settings
from src.models.base.base_model import BaseMLModel
from src.models.registry.model_registry import ModelRegistry


class DummyStubModel(BaseMLModel):
    def __init__(self) -> None:
        self.load_calls = 0

    def load(self) -> None:
        self.load_calls += 1

    def predict(self, inputs: Any) -> Any:
        return inputs

    def evaluate(self, dataset: Any) -> dict[str, float]:
        return {"acc": 1.0}

    def get_model_metadata(self) -> dict[str, Any]:
        return {"name": "dummy", "loaded": self.load_calls > 0}


def test_registry_lazy_loads_once() -> None:
    registry = ModelRegistry()
    created = 0

    def loader() -> BaseMLModel:
        nonlocal created
        created += 1
        return DummyStubModel()

    registry.register("detector", "1.0.0", "cpu", loader)
    assert created == 0
    assert registry.info()[0].loaded is False

    m1 = registry.get("detector")
    m2 = registry.get("detector")
    assert m1 is m2
    assert created == 1
    assert isinstance(m1, DummyStubModel)
    assert m1.load_calls == 1
    assert registry.info()[0].loaded is True


def test_models_route_requires_token_and_lists_models() -> None:
    app = create_app()
    app.state.model_registry.register("reid", "0.1.0", "cpu", DummyStubModel)

    client = TestClient(app)
    assert client.get("/models").status_code == 401

    token = get_settings().ml_service_token.get_secret_value()
    res = client.get("/models", headers={"x-service-token": token})
    assert res.status_code == 200
    assert res.json() == {
        "models": [{"name": "reid", "version": "0.1.0", "device": "cpu", "loaded": False}]
    }
