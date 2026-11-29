"""FastAPI application factory with lifespan client management."""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from src.api.middleware.request_id import RequestIdMiddleware
from src.api.routes.detect import router as detect_router
from src.api.routes.embed import router as embed_router
from src.api.routes.enroll import router as enroll_router
from src.api.routes.fuse import router as fuse_router
from src.api.routes.health import router as health_router
from src.api.routes.metrics import router as metrics_router
from src.api.routes.models import router as models_router
from src.api.routes.quality import router as quality_router
from src.config.settings import get_settings
from src.core.exceptions.errors import register_exception_handlers
from src.core.tracing import init_otel
from src.infrastructure.logging.logger import configure_logging
from src.infrastructure.pinecone.client import create_pinecone_client
from src.infrastructure.pinecone_store import PineconeStore
from src.infrastructure.redis.client import create_redis_client
from src.models.classical.fusion.artifact_loader import FusionArtifactLoader
from src.models.registry.model_registry import ModelRegistry
from src.models.registry.setup import register_default_models


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    register_default_models(app.state.model_registry, settings)
    app.state.redis = create_redis_client(settings)
    app.state.pinecone = create_pinecone_client(settings)
    app.state.vector_store = PineconeStore(
        client=app.state.pinecone,
        face_index_name=settings.pinecone_index_face,
        reid_index_name=settings.pinecone_index_reid,
    )
    try:
        yield
    finally:
        await app.state.redis.aclose()


def create_app() -> FastAPI:
    configure_logging()
    app = FastAPI(title="SentinelVision ML Service", version="0.1.0", lifespan=lifespan)
    app.state.model_registry = ModelRegistry()
    app.state.fusion_bundle = FusionArtifactLoader.load_active(
        get_settings().model_dir / "fusion"
    )
    app.add_middleware(RequestIdMiddleware)
    register_exception_handlers(app)
    app.include_router(health_router)
    app.include_router(metrics_router)
    app.include_router(models_router)
    app.include_router(enroll_router)
    app.include_router(fuse_router)
    app.include_router(detect_router)
    app.include_router(embed_router)
    app.include_router(quality_router)
    init_otel(app)
    return app


app = create_app()
