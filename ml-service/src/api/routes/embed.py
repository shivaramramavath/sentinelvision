"""POST /embed/face and POST /embed/reid endpoints."""

from __future__ import annotations

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, Request, UploadFile
from pydantic import BaseModel

from src.api.dependencies.auth import require_service_token
from src.core.exceptions.errors import MLServiceError

router = APIRouter(prefix="/embed", tags=["embed"])

MAX_EMBED_BYTES = 15 * 1024 * 1024


class EmbedResponse(BaseModel):
    vector: list[float]
    dim: int
    embeddingVersion: str


def _decode_image(raw: bytes) -> np.ndarray:
    if len(raw) == 0:
        raise MLServiceError("EMPTY_IMAGE", "Uploaded image is empty", status_code=400)
    if len(raw) > MAX_EMBED_BYTES:
        raise MLServiceError("IMAGE_TOO_LARGE", "Image exceeds 15 MB limit", status_code=400)
    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise MLServiceError("INVALID_IMAGE", "Unable to decode image", status_code=400)
    return img


@router.post(
    "/face",
    response_model=EmbedResponse,
    dependencies=[Depends(require_service_token)],
)
async def embed_face(request: Request, file: UploadFile = File(...)) -> EmbedResponse:
    """Compute a single L2-normalised face embedding."""
    img = _decode_image(await file.read())
    embedder = request.app.state.model_registry.get("arcface")
    vecs = embedder.predict(img)
    vec = [float(x) for x in vecs[0]]
    return EmbedResponse(
        vector=vec,
        dim=len(vec),
        embeddingVersion=getattr(embedder, "embedding_version", "arcface:512"),
    )


@router.post(
    "/reid",
    response_model=EmbedResponse,
    dependencies=[Depends(require_service_token)],
)
async def embed_reid(request: Request, file: UploadFile = File(...)) -> EmbedResponse:
    """Compute a single L2-normalised body ReID embedding."""
    img = _decode_image(await file.read())
    embedder = request.app.state.model_registry.get("osnet")
    vecs = embedder.predict(img)
    vec = [float(x) for x in vecs[0]]
    return EmbedResponse(
        vector=vec,
        dim=len(vec),
        embeddingVersion=getattr(embedder, "embedding_version", "osnet:512"),
    )
