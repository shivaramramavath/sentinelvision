"""Internal fusion scoring route with strict active-artifact refusal rule."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from src.api.dependencies.auth import require_service_token
from src.core.exceptions.errors import MLServiceError
from src.models.classical.fusion.artifact_loader import LoadedFusionBundle
from src.models.classical.fusion.features import FusionFeatures

router = APIRouter(dependencies=[Depends(require_service_token)])


class FuseResponse(BaseModel):
    probability: float
    version: str
    autoThreshold: float
    faceOnlyStrict: float
    targetMet: bool


@router.post("/fuse", response_model=FuseResponse)
async def fuse_scores(payload: FusionFeatures, request: Request) -> FuseResponse:
    bundle: LoadedFusionBundle | None = getattr(request.app.state, "fusion_bundle", None)
    if bundle is None or bundle.meta.status != "active":
        raise MLServiceError(
            "FUSION_NOT_READY",
            "No active calibrated fusion artifact is loaded; refusing to emit candidates.",
            status_code=503,
        )

    prob = bundle.predict_calibrated(payload)
    return FuseResponse(
        probability=round(prob, 6),
        version=bundle.meta.version,
        autoThreshold=bundle.meta.autoThreshold,
        faceOnlyStrict=bundle.meta.faceOnlyStrict,
        targetMet=bundle.meta.targetMet,
    )
