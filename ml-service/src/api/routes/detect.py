"""POST /detect endpoint for person and face detection."""

from __future__ import annotations

import time

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, Request, UploadFile
from pydantic import BaseModel

from src.api.dependencies.auth import require_service_token
from src.core.exceptions.errors import MLServiceError
from src.models.contracts import Box, FaceDet

router = APIRouter(tags=["detect"])

MAX_DETECT_BYTES = 15 * 1024 * 1024


class DetectResponse(BaseModel):
    persons: list[Box]
    faces: list[FaceDet]
    inference_ms: float


def _decode_image(raw: bytes) -> np.ndarray:
    if len(raw) == 0:
        raise MLServiceError("EMPTY_IMAGE", "Uploaded image is empty", status_code=400)
    if len(raw) > MAX_DETECT_BYTES:
        raise MLServiceError("IMAGE_TOO_LARGE", "Image exceeds 15 MB limit", status_code=400)
    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise MLServiceError("INVALID_IMAGE", "Unable to decode image", status_code=400)
    return img


@router.post(
    "/detect",
    response_model=DetectResponse,
    dependencies=[Depends(require_service_token)],
)
async def detect(request: Request, file: UploadFile = File(...)) -> DetectResponse:
    """Detect persons and faces in an uploaded image."""
    raw = await file.read()
    img = _decode_image(raw)

    registry = request.app.state.model_registry
    t0 = time.perf_counter()
    person_det = registry.get("yolo_person")
    face_det = registry.get("scrfd_face")

    persons = person_det.predict(img)
    faces = face_det.predict(img)
    elapsed_ms = (time.perf_counter() - t0) * 1000.0

    return DetectResponse(persons=persons, faces=faces, inference_ms=round(elapsed_ms, 2))
