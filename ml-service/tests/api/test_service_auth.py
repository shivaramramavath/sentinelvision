"""Tests for constant-time service-token authentication."""

from fastapi import APIRouter, Depends
from fastapi.testclient import TestClient

from src.api.dependencies.auth import require_service_token
from src.app import create_app
from src.config.settings import get_settings


def test_service_token_rejects_missing_or_wrong_and_accepts_valid() -> None:
    app = create_app()
    protected = APIRouter(dependencies=[Depends(require_service_token)])

    @protected.get("/internal/ping")
    async def internal_ping() -> dict[str, bool]:
        return {"ok": True}

    app.include_router(protected)
    client = TestClient(app)
    token = get_settings().ml_service_token.get_secret_value()

    missing = client.get("/internal/ping")
    assert missing.status_code == 401
    assert missing.json()["error"]["code"] == "AUTH_INVALID_SERVICE_TOKEN"

    wrong = client.get("/internal/ping", headers={"x-service-token": "wrong"})
    assert wrong.status_code == 401

    valid = client.get("/internal/ping", headers={"x-service-token": token})
    assert valid.status_code == 200
    assert valid.json() == {"ok": True}
