"""POST /quality endpoint for running the face or body quality gate chain."""

from __future__ import annotations

from typing import Any, Literal

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, Form, UploadFile

from src.api.dependencies.auth import require_service_token
from src.core.exceptions.errors import MLServiceError
from src.inference.pipeline.gate.chain import GateResult
from src.inference.pipeline.gate.config import load_gate_config
from src.inference.pipeline.gate.quality import build_body_gate, build_face_gate

router = APIRouter(tags=["quality"])

MAX_CROP_BYTES = 8 * 1024 * 1024


def _decode_crop(raw: bytes) -> np.ndarray:
    if len(raw) == 0:
        raise MLServiceError("EMPTY_IMAGE", "Uploaded crop is empty", status_code=400)
    if len(raw) > MAX_CROP_BYTES:
        raise MLServiceError("IMAGE_TOO_LARGE", "Crop exceeds 8 MB limit", status_code=400)
    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise MLServiceError("INVALID_IMAGE", "Unable to decode crop", status_code=400)
    return img


@router.post("/quality", response_model=GateResult, dependencies=[Depends(require_service_token)])
async def evaluate_quality(
    file: UploadFile = File(...),
    kind: Literal["face", "body"] = Form(default="face"),
    yaw: float | None = Form(default=None),
    score: float | None = Form(default=None),
) -> GateResult:
    """Evaluate a face or body crop against the configured quality gate chain."""
    raw = await file.read()
    crop = _decode_crop(raw)
    cfg = load_gate_config()

    meta: dict[str, Any] = {}
    if yaw is not None:
        meta["yaw"] = yaw
    if score is not None:
        meta["score"] = score

    chain = build_face_gate(cfg) if kind == "face" else build_body_gate(cfg)
    return chain.evaluate(crop, meta)
