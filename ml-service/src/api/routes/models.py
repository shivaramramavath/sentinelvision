"""Internal model registry inspection route."""

from fastapi import APIRouter, Depends, Request

from src.api.dependencies.auth import require_service_token
from src.config.settings import get_settings
from src.models.classical.fusion.artifact_loader import LoadedFusionBundle
from src.models.registry.model_registry import ModelInfo, ModelRegistry
from src.models.registry.startup import load_and_verify_active_artifacts

router = APIRouter(dependencies=[Depends(require_service_token)])


@router.get("/models")
async def list_models(request: Request) -> dict[str, object]:
    registry: ModelRegistry = request.app.state.model_registry
    bundle: LoadedFusionBundle | None = getattr(request.app.state, "fusion_bundle", None)
    active_versions: dict[str, str] = getattr(request.app.state, "active_versions", {})
    integrity_errors: dict[str, str] = getattr(request.app.state, "registry_errors", {})
    models: list[ModelInfo] = registry.info()
    out: dict[str, object] = {"models": models}
    if bundle is not None:
        out["fusion"] = bundle.meta.model_dump()
    if active_versions:
        out["activeVersions"] = active_versions
    if integrity_errors:
        out["integrityErrors"] = integrity_errors
    return out


@router.post("/internal/models/reload")
async def reload_models(request: Request) -> dict[str, object]:
    settings = get_settings()
    state = load_and_verify_active_artifacts(
        settings.model_dir,
        expected_embedding_dim=settings.embedding_dim,
    )
    request.app.state.artifact_registry = state.artifact_registry
    request.app.state.active_versions = state.active_versions
    request.app.state.registry_errors = state.integrity_errors
    request.app.state.fusion_bundle = state.fusion_bundle
    return {
        "reloaded": True,
        "activeVersions": state.active_versions,
        "integrityErrors": state.integrity_errors,
    }
