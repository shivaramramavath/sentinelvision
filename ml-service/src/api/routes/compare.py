"""POST /compare endpoint comparing two images or sighting URLs using matcher embedders."""

from __future__ import annotations

import cv2
import numpy as np
from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel

from src.api.dependencies.auth import require_service_token
from src.api.routes.trail import _fetch_image
from src.config.settings import Settings, get_settings
from src.core.exceptions.errors import MLServiceError
from src.models.registry.model_registry import ModelRegistry

router = APIRouter(dependencies=[Depends(require_service_token)])


class CompareRequest(BaseModel):
    image_a: str | None = None
    image_b: str | None = None
    sighting_a: str | None = None
    sighting_b: str | None = None


class CompareResponse(BaseModel):
    face_sim: float | None = None
    reid_sim: float | None = None
    note: str


def _cosine_sim(a: np.ndarray, b: np.ndarray) -> float:
    va = np.asarray(a, dtype=np.float32).reshape(-1)
    vb = np.asarray(b, dtype=np.float32).reshape(-1)
    na = float(np.linalg.norm(va))
    nb = float(np.linalg.norm(vb))
    if na <= 1e-12 or nb <= 1e-12:
        return 0.0
    return float(np.clip(np.dot(va, vb) / (na * nb), -1.0, 1.0))


def _build_note(face_sim: float | None, reid_sim: float | None) -> str:
    face_match = face_sim is not None and face_sim >= 0.55
    reid_match = reid_sim is not None and reid_sim >= 0.55
    if face_sim is None:
        if reid_match:
            return "Face unavailable; clothing matches"
        return "Face unavailable; low body similarity"
    if face_match and reid_match:
        return "Face and body match"
    if face_match and not reid_match:
        return "Face matches; clothing differs"
    if not face_match and reid_match:
        return "Body matches; face differs"
    return "Neither face nor body match"


def _decode_bytes(raw: bytes) -> np.ndarray:
    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise MLServiceError("INVALID_IMAGE", "Could not decode uploaded image", status_code=400)
    return img


def _crop_face(img: np.ndarray, registry: ModelRegistry) -> np.ndarray | None:
    try:
        face_det = registry.get("face_detector")
        faces = face_det.detect(img)
    except Exception:
        return None
    if not faces:
        return None
    f = max(faces, key=lambda d: d.score)
    h, w = img.shape[:2]
    x1, y1 = max(0, int(f.x1)), max(0, int(f.y1))
    x2, y2 = min(w, int(f.x2)), min(h, int(f.y2))
    if x2 <= x1 or y2 <= y1:
        return None
    return img[y1:y2, x1:x2]


@router.post("/compare", response_model=CompareResponse)
async def compare_images(
    request: Request,
    settings: Settings = Depends(get_settings),
) -> CompareResponse:
    content_type = request.headers.get("content-type", "")
    if "multipart/form-data" in content_type:
        form = await request.form()
        fa = form.get("file_a")
        fb = form.get("file_b")
        if fa is None or fb is None:
            raise MLServiceError(
                "VALIDATION_FAILED",
                "Multipart /compare requires file_a and file_b.",
                status_code=400,
            )
        img_a = _decode_bytes(await fa.read())  # type: ignore[union-attr]
        img_b = _decode_bytes(await fb.read())  # type: ignore[union-attr]
    else:
        body = CompareRequest.model_validate(await request.json())
        url_a = body.image_a or body.sighting_a
        url_b = body.image_b or body.sighting_b
        if not url_a or not url_b:
            raise MLServiceError(
                "VALIDATION_FAILED",
                "Provide image_a/image_b or sighting_a/sighting_b URLs.",
                status_code=400,
            )
        img_a = await _fetch_image(url_a, settings)
        img_b = await _fetch_image(url_b, settings)

    registry: ModelRegistry = request.app.state.model_registry
    body_embedder = registry.get("body_embedder")
    body_vecs = body_embedder.embed(np.stack([img_a, img_b]))
    reid_sim = round(_cosine_sim(body_vecs[0], body_vecs[1]), 4)

    face_sim: float | None = None
    crop_a = _crop_face(img_a, registry)
    crop_b = _crop_face(img_b, registry)
    if crop_a is not None and crop_b is not None:
        face_embedder = registry.get("face_embedder")
        vec_a = face_embedder.embed(np.expand_dims(crop_a, axis=0))[0]
        vec_b = face_embedder.embed(np.expand_dims(crop_b, axis=0))[0]
        face_sim = round(_cosine_sim(vec_a, vec_b), 4)

    return CompareResponse(
        face_sim=face_sim,
        reid_sim=reid_sim,
        note=_build_note(face_sim, reid_sim),
    )
