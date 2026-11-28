"""Tests for pydantic-settings validation and envelope error handling."""

import pytest
from fastapi import APIRouter
from fastapi.testclient import TestClient
from pydantic import ValidationError

from src.app import create_app
from src.config.settings import Settings
from src.core.exceptions.errors import MLServiceError


def test_invalid_settings_fail_fast(monkeypatch: pytest.MonkeyPatch) -> None:
    for key in [
        "KAFKA_BROKERS",
        "REDIS_URL",
        "PINECONE_API_KEY",
        "PINECONE_INDEX_FACE",
        "PINECONE_INDEX_REID",
        "API_BASE_URL",
        "ML_SERVICE_TOKEN",
    ]:
        monkeypatch.delenv(key, raising=False)

    with pytest.raises(ValidationError):
        Settings(_env_file=None)


def test_error_envelope_and_request_id() -> None:
    app = create_app()
    test_router = APIRouter()

    @test_router.get("/boom")
    async def boom() -> None:
        raise MLServiceError("ML_BAD_INPUT", "Invalid frame", status_code=422, details={"f": "x"})

    app.include_router(test_router)
    client = TestClient(app)
    req_id = "11111111-2222-4333-8444-555555555555"
    res = client.get("/boom", headers={"x-request-id": req_id})

    assert res.status_code == 422
    assert res.headers["x-request-id"] == req_id
    assert res.json() == {
        "data": None,
        "error": {"code": "ML_BAD_INPUT", "message": "Invalid frame", "details": {"f": "x"}},
        "meta": {"requestId": req_id},
    }
