"""POST /match endpoint for in-memory watchlist search (zero persistence)."""

from __future__ import annotations

from fastapi import APIRouter, Depends, File, Request, UploadFile

from src.api.dependencies.auth import require_service_token
from src.prediction.services.match_service import MatchResponse, MatchService

router = APIRouter(dependencies=[Depends(require_service_token)])


@router.post("/match", response_model=MatchResponse)
async def match_images(
    request: Request,
    files: list[UploadFile] = File(...),
) -> MatchResponse:
    raw_images = [await f.read() for f in files]
    service = MatchService(
        registry=request.app.state.model_registry,
        vector_store=request.app.state.vector_store,
    )
    return service.match_images(raw_images)
