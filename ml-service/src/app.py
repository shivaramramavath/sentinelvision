"""FastAPI application factory with lifespan client management."""

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from src.api.middleware.request_id import RequestIdMiddleware
from src.api.routes.compare import router as compare_router
from src.api.routes.detect import router as detect_router
from src.api.routes.embed import router as embed_router
from src.api.routes.enroll import router as enroll_router
from src.api.routes.fuse import router as fuse_router
from src.api.routes.health import router as health_router
from src.api.routes.match import router as match_router
from src.api.routes.metrics import router as metrics_router
from src.api.routes.models import router as models_router
from src.api.routes.quality import router as quality_router
from src.api.routes.trail import router as trail_router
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
from src.models.registry.startup import load_and_verify_active_artifacts


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    settings = get_settings()
    register_default_models(app.state.model_registry, settings)
    reg_state = load_and_verify_active_artifacts(
        settings.model_dir,
        expected_embedding_dim=settings.embedding_dim,
    )
    app.state.artifact_registry = reg_state.artifact_registry
    app.state.active_versions = reg_state.active_versions
    app.state.registry_errors = reg_state.integrity_errors
    app.state.fusion_bundle = reg_state.fusion_bundle

    app.state.redis = create_redis_client(settings)
    app.state.pinecone = create_pinecone_client(settings)
    app.state.vector_store = PineconeStore(
        client=app.state.pinecone,
        face_index_name=settings.pinecone_index_face,
        reid_index_name=settings.pinecone_index_reid,
    )

    async def _watch_models_changed() -> None:
        logger = logging.getLogger(__name__)
        try:
            pubsub = app.state.redis.pubsub()
            await pubsub.subscribe("models:changed")
            async for msg in pubsub.listen():
                if msg.get("type") != "message":
                    continue
                new_state = load_and_verify_active_artifacts(
                    settings.model_dir,
                    expected_embedding_dim=settings.embedding_dim,
                )
                app.state.artifact_registry = new_state.artifact_registry
                app.state.active_versions = new_state.active_versions
                app.state.registry_errors = new_state.integrity_errors
                app.state.fusion_bundle = new_state.fusion_bundle
                logger.info("Reloaded active models on models:changed")
        except asyncio.CancelledError:
            raise
        except Exception:
            logger.debug("models:changed listener stopped")

    watcher_task = asyncio.create_task(_watch_models_changed(), name="models-changed-watcher")
    try:
        yield
    finally:
        watcher_task.cancel()
        await asyncio.gather(watcher_task, return_exceptions=True)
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
    app.include_router(trail_router)
    app.include_router(compare_router)
    app.include_router(match_router)
    init_otel(app)
    return app


app = create_app()
