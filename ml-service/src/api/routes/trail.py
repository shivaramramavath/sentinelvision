"""Internal endpoints for per-case trail vector upsert and deletion."""

from __future__ import annotations

from urllib.parse import urlparse

import cv2
import httpx
import numpy as np
from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, Field

from src.api.dependencies.auth import require_service_token
from src.config.settings import Settings, get_settings
from src.core.exceptions.errors import MLServiceError
from src.infrastructure.trail_store import ITrailStore, TrailStore
from src.models.registry.model_registry import ModelRegistry

router = APIRouter(dependencies=[Depends(require_service_token)])


class TrailImagesInput(BaseModel):
    face: str | None = None
    reid: str | None = None


class TrailUpsertRequest(BaseModel):
    sightingId: str = Field(min_length=1)
    caseId: str = Field(min_length=1)
    cameraId: str = Field(min_length=1)
    ts: int = Field(ge=0)
    images: TrailImagesInput


class TrailUpsertResponse(BaseModel):
    vectorIds: list[str]


def _validate_allowed_url(url: str, settings: Settings) -> None:
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    allowed = {h.strip().lower() for h in settings.allowed_image_hosts.split(",") if h.strip()}
    if parsed.scheme not in ("http", "https") or host not in allowed:
        raise MLServiceError(
            "IMAGE_HOST_NOT_ALLOWED",
            f"Image host '{host}' is not in ALLOWED_IMAGE_HOSTS",
            status_code=400,
        )


async def _fetch_image(url: str, settings: Settings) -> np.ndarray:
    _validate_allowed_url(url, settings)
    async with httpx.AsyncClient(timeout=10.0) as client:
        resp = await client.get(url)
    resp.raise_for_status()
    arr = np.frombuffer(resp.content, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise MLServiceError("INVALID_IMAGE", "Could not decode image bytes", status_code=400)
    return img


def _get_trail_store(request: Request, settings: Settings) -> ITrailStore:
    store = getattr(request.app.state, "trail_store", None)
    if store is None:
        store = TrailStore(request.app.state.vector_store, embedding_dim=settings.embedding_dim)
        request.app.state.trail_store = store
    return store


@router.post("/trail/upsert", response_model=TrailUpsertResponse)
async def upsert_trail(
    payload: TrailUpsertRequest,
    request: Request,
    settings: Settings = Depends(get_settings),
) -> TrailUpsertResponse:
    registry: ModelRegistry = request.app.state.model_registry
    trail_store = _get_trail_store(request, settings)
    vector_ids: list[str] = []

    if payload.images.face:
        face_img = await _fetch_image(payload.images.face, settings)
        face_embedder = registry.get("face_embedder")
        vec = face_embedder.embed(np.expand_dims(face_img, axis=0))[0].tolist()
        vid = trail_store.upsert(
            sighting_id=payload.sightingId,
            case_id=payload.caseId,
            camera_id=payload.cameraId,
            ts_ms=payload.ts,
            modality="face",
            vector=vec,
            embedding_version=face_embedder.embedding_version,
        )
        vector_ids.append(vid)

    if payload.images.reid:
        reid_img = await _fetch_image(payload.images.reid, settings)
        body_embedder = registry.get("body_embedder")
        vec = body_embedder.embed(np.expand_dims(reid_img, axis=0))[0].tolist()
        vid = trail_store.upsert(
            sighting_id=payload.sightingId,
            case_id=payload.caseId,
            camera_id=payload.cameraId,
            ts_ms=payload.ts,
            modality="reid",
            vector=vec,
            embedding_version=body_embedder.embedding_version,
        )
        vector_ids.append(vid)

    return TrailUpsertResponse(vectorIds=vector_ids)


@router.delete("/trail")
async def delete_trail(
    request: Request,
    sightingId: str | None = Query(default=None),
    caseId: str | None = Query(default=None),
    settings: Settings = Depends(get_settings),
) -> dict[str, bool]:
    if not sightingId and not caseId:
        raise MLServiceError(
            "VALIDATION_FAILED",
            "Provide sightingId or caseId query parameter.",
            status_code=400,
        )
    trail_store = _get_trail_store(request, settings)
    if sightingId:
        trail_store.delete_by_sighting(sightingId)
    if caseId:
        trail_store.delete_by_case(caseId)
    return {"ok": True}
