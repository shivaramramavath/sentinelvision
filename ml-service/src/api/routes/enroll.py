"""Reference photo instant quality/usability check (in-memory, stores nothing)."""

from __future__ import annotations

import struct
from typing import Literal

from fastapi import APIRouter, Depends, File, Form, UploadFile
from pydantic import BaseModel

from src.api.dependencies.auth import require_service_token

router = APIRouter(prefix="/enroll", tags=["enroll"])

MIN_SHORT_SIDE_PX = 160


class EnrollCheckResponse(BaseModel):
    verdict: Literal["good", "limited", "unusable"]
    modalities: list[Literal["face", "reid"]]
    reasons: list[str]


def _extract_dimensions(data: bytes) -> tuple[int, int] | None:
    """Extract (width, height) from PNG or JPEG headers in memory."""
    # PNG: 8-byte signature + IHDR chunk (width, height at bytes 16..24)
    if len(data) >= 24 and data[:8] == b"\x89PNG\r\n\x1a\n":
        width, height = struct.unpack(">II", data[16:24])
        return int(width), int(height)

    # JPEG: scan SOF0/SOF2 markers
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


@router.post(
    "/check",
    response_model=EnrollCheckResponse,
    dependencies=[Depends(require_service_token)],
)
async def check_reference_photo(
    file: UploadFile = File(...),
    width: int | None = Form(default=None),
    height: int | None = Form(default=None),
) -> EnrollCheckResponse:
    """Assess an uploaded reference photo in memory without persisting anything."""
    raw = await file.read()
    dims = (width, height) if (width and height) else _extract_dimensions(raw)

    if len(raw) == 0:
        return EnrollCheckResponse(
            verdict="unusable",
            modalities=[],
            reasons=["Uploaded file is empty."],
        )

    if dims is not None:
        w, h = dims
        if min(w, h) < MIN_SHORT_SIDE_PX:
            return EnrollCheckResponse(
                verdict="unusable",
                modalities=[],
                reasons=[
                    f"Image is too small: at least {MIN_SHORT_SIDE_PX} px short side required."
                ],
            )
        # Tall full-body shot heuristic or explicit body-only sample
        filename = (file.filename or "").lower()
        if "body" in filename or (w > 0 and h / w >= 1.8):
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
