"""API tests for /health and /ready against real Redis, Kafka, and Pinecone."""

from fastapi.testclient import TestClient

from src.app import create_app
from src.config.settings import get_settings


def test_ready_when_infra_healthy() -> None:
    with TestClient(create_app()) as client:
        res = client.get("/ready")
        assert res.status_code == 200
        body = res.json()
        assert body["status"] == "ok"
        assert body["checks"]["redis"]["ok"] is True
        assert body["checks"]["kafka"]["ok"] is True
        assert body["checks"]["pinecone"]["ok"] is True


def test_ready_returns_503_when_redis_unreachable() -> None:
    base = get_settings()
    bad_settings = base.model_copy(update={"redis_url": "redis://127.0.0.1:6399/0"})

    app = create_app()
    app.dependency_overrides[get_settings] = lambda: bad_settings

    with TestClient(app) as client:
        # Override app.state.redis with unreachable client
        from src.infrastructure.redis.client import create_redis_client

        app.state.redis = create_redis_client(bad_settings)
        res = client.get("/ready")
        assert res.status_code == 503
        body = res.json()
        assert body["error"]["code"] == "HEALTH_NOT_READY"
        assert body["error"]["details"]["checks"]["redis"]["ok"] is False
