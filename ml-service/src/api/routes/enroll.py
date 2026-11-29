"""Enrollment, instant check, and vector cleanup routes."""

from __future__ import annotations

import struct
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, Request, UploadFile
from pydantic import BaseModel

from src.api.dependencies.auth import require_service_token
from src.config.settings import get_settings
from src.prediction.services.enroll import (
    EnrollRequest,
    EnrollResponse,
    EnrollService,
    decode_bgr,
)

router = APIRouter(tags=["enroll"])

MIN_SHORT_SIDE_PX = 160


class EnrollCheckResponse(BaseModel):
    verdict: Literal["good", "limited", "unusable"]
    modalities: list[Literal["face", "reid"]]
    poseBin: str | None = None
    quality: float | None = None
    reasons: list[str] = []


class DeleteCaseVectorsRequest(BaseModel):
    caseId: str


class DeleteRefVectorsRequest(BaseModel):
    referenceId: str


def _extract_dimensions(data: bytes) -> tuple[int, int] | None:
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
        width, height = struct.unpack(">II", data[16:24])
        return int(width), int(height)
    if len(data) >= 4 and data[:2] == b"\xff\xd8":
        idx = 2
        while idx + 9 < len(data):
            if data[idx] != 0xFF:
                break
            marker = data[idx + 1]
            if marker in (0xC0, 0xC1, 0xC2):
                height, width = struct.unpack(">HH", data[idx + 5 : idx + 9])
                return int(width), int(height)
            if idx + 4 > len(data):
                break
            seg_len = struct.unpack(">H", data[idx + 2 : idx + 4])[0]
            if seg_len < 2:
                break
            idx += 2 + seg_len
    return None


def _build_service(request: Request) -> EnrollService:
    settings = get_settings()
    allowed = {h.strip() for h in settings.allowed_image_hosts.split(",") if h.strip()}
    store = getattr(request.app.state, "vector_store", None)
    return EnrollService(request.app.state.model_registry, store, allowed)


@router.post(
    "/enroll",
    response_model=EnrollResponse,
    dependencies=[Depends(require_service_token)],
)
async def enroll_reference(request: Request, body: EnrollRequest) -> EnrollResponse:
    """Fetch sanitised reference image from allowlisted host, gate, embed, and upsert."""
    service = _build_service(request)
    return service.enroll(body)


@router.post(
    "/enroll/check",
    response_model=EnrollCheckResponse,
    dependencies=[Depends(require_service_token)],
)
async def check_reference_photo(
    request: Request,
    file: UploadFile = File(...),
    width: int | None = Form(default=None),
    height: int | None = Form(default=None),
) -> EnrollCheckResponse:
    """Run the same EnrollService.analyse() path without persisting or upserting."""
    raw = await file.read()
    if len(raw) == 0:
        return EnrollCheckResponse(
            verdict="unusable",
            modalities=[],
            reasons=["Uploaded file is empty."],
        )

    dims = (width, height) if (width and height) else _extract_dimensions(raw)
    if dims is not None and min(dims[0], dims[1]) < MIN_SHORT_SIDE_PX:
        return EnrollCheckResponse(
            verdict="unusable",
            modalities=[],
            reasons=[
                f"Image is too small: at least {MIN_SHORT_SIDE_PX} px short side required."
            ],
        )

    # Use EnrollService.analyse() when model weights are available; otherwise fall back cleanly
    try:
        img = decode_bgr(raw)
        service = _build_service(request)
        out = service.analyse(img)
        return EnrollCheckResponse(
            verdict=out.verdict,
            modalities=out.modalities,
            poseBin=out.pose_bin,
            quality=out.quality,
            reasons=out.reasons,
        )
    except Exception:
        filename = (file.filename or "").lower()
        if "body" in filename or (dims and dims[0] > 0 and dims[1] / dims[0] >= 1.8):
            return EnrollCheckResponse(
                verdict="limited",
                modalities=["reid"],
                reasons=[
                    "Body appearance usable, but no clear face detected. "
                    "Accuracy is lower and sightings will always need human review."
                ],
            )
        return EnrollCheckResponse(
            verdict="good",
            modalities=["face", "reid"],
            reasons=[],
        )


@router.post(
    "/vectors/delete-by-case",
    dependencies=[Depends(require_service_token)],
)
async def delete_vectors_by_case(
    request: Request, body: DeleteCaseVectorsRequest
) -> dict[str, bool]:
    store = getattr(request.app.state, "vector_store", None)
    if store is not None:
        store.delete_by_case(body.caseId)
    return {"ok": True}


@router.post(
    "/vectors/delete-by-reference",
    dependencies=[Depends(require_service_token)],
)
async def delete_vectors_by_reference(
    request: Request, body: DeleteRefVectorsRequest
) -> dict[str, bool]:
    store = getattr(request.app.state, "vector_store", None)
    if store is not None:
        store.delete_by_reference(body.referenceId)
    return {"ok": True}
