"""FastAPI application factory for SentinelVision ML Service."""

from fastapi import FastAPI

from src.api.middleware.request_id import RequestIdMiddleware
from src.api.routes.health import router as health_router
from src.core.exceptions.errors import register_exception_handlers
from src.infrastructure.logging.logger import configure_logging


def create_app() -> FastAPI:
    configure_logging()
    app = FastAPI(title="SentinelVision ML Service", version="0.1.0")
    app.add_middleware(RequestIdMiddleware)
    register_exception_handlers(app)
    app.include_router(health_router)
    return app


app = create_app()
