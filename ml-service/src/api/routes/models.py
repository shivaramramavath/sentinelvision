"""Internal model registry inspection route."""

from fastapi import APIRouter, Depends, Request

from src.api.dependencies.auth import require_service_token
from src.models.classical.fusion.artifact_loader import LoadedFusionBundle
from src.models.registry.model_registry import ModelInfo, ModelRegistry

router = APIRouter(dependencies=[Depends(require_service_token)])


@router.get("/models")
async def list_models(request: Request) -> dict[str, object]:
    registry: ModelRegistry = request.app.state.model_registry
    bundle: LoadedFusionBundle | None = getattr(request.app.state, "fusion_bundle", None)
    models: list[ModelInfo] = registry.info()
    return {
        "models": models,
        "fusion": bundle.meta.model_dump() if bundle is not None else None,
    }
