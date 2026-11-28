"""Internal model registry inspection route."""

from fastapi import APIRouter, Depends, Request

from src.api.dependencies.auth import require_service_token
from src.models.registry.model_registry import ModelInfo, ModelRegistry

router = APIRouter(dependencies=[Depends(require_service_token)])


@router.get("/models")
async def list_models(request: Request) -> dict[str, list[ModelInfo]]:
    registry: ModelRegistry = request.app.state.model_registry
    return {"models": registry.info()}
