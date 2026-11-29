"""Enrollment & instant-check service sharing the exact detect -> gate -> embed path."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal
from urllib.parse import urlparse

import cv2
import httpx
import numpy as np
from pydantic import BaseModel, HttpUrl

from src.core.exceptions.errors import MLServiceError
from src.inference.pipeline.gate.config import load_gate_config
from src.inference.pipeline.gate.quality import build_body_gate, build_face_gate
from src.infrastructure.pinecone_store import IVectorStore
from src.models.arcface import align_face_112
from src.models.registry.model_registry import ModelRegistry
from src.prediction.services.pose_binner import PoseBinner


class EnrollRequest(BaseModel):
    caseId: str
    referenceId: str
    imageUrl: HttpUrl
    source: Literal["uploaded", "promoted"] = "uploaded"


class EnrollResponse(BaseModel):
    status: Literal["enrolled", "rejected"]
    modalities: list[Literal["face", "reid"]]
    poseBin: str | None = None
    quality: float | None = None
    modelVersion: str
    vectorIds: list[str] = []
    rejectReason: str | None = None


@dataclass
class AnalysisOutput:
    verdict: Literal["good", "limited", "unusable"]
    modalities: list[Literal["face", "reid"]]
    pose_bin: str | None
    quality: float | None
    reasons: list[str]
    model_version: str
    face_vector: list[float] | None = None
    body_vector: list[float] | None = None


def validate_allowed_url(url: str, allowed_hosts: set[str]) -> None:
    parsed = urlparse(url)
    host = (parsed.hostname or "").lower()
    if parsed.scheme not in {"https", "http"} or host not in allowed_hosts:
        raise MLServiceError(
            "SSRF_BLOCKED_HOST",
            f"Image host '{host}' is not in the allowlist.",
            status_code=400,
        )


def fetch_image_bytes(url: str, allowed_hosts: set[str], timeout_sec: float = 5.0) -> bytes:
    validate_allowed_url(url, allowed_hosts)
    with httpx.Client(timeout=timeout_sec, follow_redirects=False) as client:
        resp = client.get(url)
        if resp.status_code >= 400:
            raise MLServiceError(
                "IMAGE_FETCH_FAILED",
                f"Failed to fetch image ({resp.status_code}).",
                status_code=502,
            )
        return resp.content


def decode_bgr(raw: bytes) -> np.ndarray:
    arr = np.frombuffer(raw, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise MLServiceError("INVALID_IMAGE", "Unable to decode image.", status_code=400)
    return img


class EnrollService:
    """Runs detect -> gate -> embed once for both /enroll and /enroll/check."""

    def __init__(
        self,
        registry: ModelRegistry,
        vector_store: IVectorStore | None,
        allowed_hosts: set[str],
    ) -> None:
        self._registry = registry
        self._store = vector_store
        self._allowed_hosts = {h.strip().lower() for h in allowed_hosts if h.strip()}
        self._binner = PoseBinner()

    def analyse(self, img: np.ndarray) -> AnalysisOutput:
        cfg = load_gate_config()
        face_gate = build_face_gate(cfg)
        body_gate = build_body_gate(cfg)

        person_det = self._registry.get("yolo_person")
        face_det = self._registry.get("scrfd_face")
        pose_est = self._registry.get("yolo_pose")
        arcface = self._registry.get("arcface")
        osnet = self._registry.get("osnet")

        persons = person_det.predict(img)
        faces = face_det.predict(img)

        modalities: list[Literal["face", "reid"]] = []
        reasons: list[str] = []
        qualities: list[float] = []
        pose_bin: str | None = None
        face_vec: list[float] | None = None
        body_vec: list[float] | None = None

        # 1. Face branch
        if faces:
            best_face = max(faces, key=lambda f: f.score)
            h, w = img.shape[:2]
            x1, y1 = max(0, int(best_face.x1)), max(0, int(best_face.y1))
            x2, y2 = min(w, int(best_face.x2)), min(h, int(best_face.y2))
            face_crop = img[y1:y2, x1:x2]
            if face_crop.size > 0:
                f_gate = face_gate.evaluate(
                    face_crop,
                    {"yaw": best_face.yaw, "score": best_face.score},
                )
                if f_gate.passed:
                    aligned = align_face_112(img, best_face.landmarks)
                    vecs = arcface.predict(aligned)
                    face_vec = [float(x) for x in vecs[0]]
                    modalities.append("face")
                    qualities.append(f_gate.quality)
                    pose_bin = self._binner.bin_face(best_face.yaw, best_face.pitch)
                else:
                    reasons.extend([f"face:{r}" for r in f_gate.reasons])
        else:
            reasons.append("No usable face detected")

        # 2. Body ReID branch
        if persons:
            best_person = max(persons, key=lambda p: p.score)
            h, w = img.shape[:2]
            x1, y1 = max(0, int(best_person.x1)), max(0, int(best_person.y1))
            x2, y2 = min(w, int(best_person.x2)), min(h, int(best_person.y2))
            body_crop = img[y1:y2, x1:x2]
            if body_crop.size > 0:
                pose_res = pose_est.predict(body_crop)
                b_gate = body_gate.evaluate(
                    body_crop,
                    {
                        "score": best_person.score,
                        "present_regions": pose_res.present_regions,
                    },
                )
                if b_gate.passed:
                    vecs = osnet.predict(body_crop)
                    body_vec = [float(x) for x in vecs[0]]
                    modalities.append("reid")
                    qualities.append(b_gate.quality)
                    if pose_bin is None:
                        pose_bin = self._binner.bin_body(
                            pose_res.present_regions,
                            pose_res.keypoints,
                        )
                else:
                    reasons.extend([f"body:{r}" for r in b_gate.reasons])
        else:
            reasons.append("No person found")

        if "face" in modalities:
            verdict: Literal["good", "limited", "unusable"] = "good"
        elif "reid" in modalities:
            verdict = "limited"
            reasons.append(
                "Body appearance usable, but no clear face detected. "
                "Accuracy is lower and sightings will always need human review."
            )
        else:
            verdict = "unusable"

        avg_quality = round(sum(qualities) / len(qualities), 4) if qualities else None
        model_version = getattr(
            arcface if "face" in modalities else osnet,
            "embedding_version",
            "sentinel-ml@1:512",
        )

        return AnalysisOutput(
            verdict=verdict,
            modalities=modalities,
            pose_bin=pose_bin,
            quality=avg_quality,
            reasons=reasons,
            model_version=model_version,
            face_vector=face_vec,
            body_vector=body_vec,
        )

    def enroll(self, req: EnrollRequest) -> EnrollResponse:
        if self._store is None:
            raise MLServiceError(
                "VECTOR_STORE_UNAVAILABLE",
                "Vector store is not initialized.",
                status_code=503,
            )

        raw = fetch_image_bytes(str(req.imageUrl), self._allowed_hosts)
        img = decode_bgr(raw)
        analysis = self.analyse(img)

        if not analysis.modalities:
            return EnrollResponse(
                status="rejected",
                modalities=[],
                poseBin=None,
                quality=None,
                modelVersion=analysis.model_version,
                vectorIds=[],
                rejectReason="; ".join(analysis.reasons) or "Image did not pass quality gate",
            )

        vector_ids: list[str] = []
        base_meta = {
            "caseId": req.caseId,
            "imageId": req.referenceId,
            "poseBin": analysis.pose_bin or "unknown",
            "quality": analysis.quality or 0.0,
            "modelVersion": analysis.model_version,
            "embeddingVersion": analysis.model_version,
            "source": req.source,
        }

        if analysis.face_vector is not None:
            vid = self._store.upsert(
                "face",
                req.referenceId,
                analysis.face_vector,
                base_meta,
                namespace="active",
            )
            vector_ids.append(vid)

        if analysis.body_vector is not None:
            vid = self._store.upsert(
                "reid",
                req.referenceId,
                analysis.body_vector,
                base_meta,
                namespace="active",
            )
            vector_ids.append(vid)

        return EnrollResponse(
            status="enrolled",
            modalities=analysis.modalities,
            poseBin=analysis.pose_bin,
            quality=analysis.quality,
            modelVersion=analysis.model_version,
            vectorIds=vector_ids,
            rejectReason=None,
        )
