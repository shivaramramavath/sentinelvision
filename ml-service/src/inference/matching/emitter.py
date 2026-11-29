"""CandidateEmitter: stores crops + 3 context frames in Redis (30m) and emits Kafka event."""

from __future__ import annotations

import uuid
from typing import Any, Literal

import cv2
import numpy as np

from src.core.types.events import (
    MatchesCandidateV1,
    MatchScores,
    VerificationEvidence,
)
from src.infrastructure.kafka_producer import IEventPublisher
from src.workers.pipeline.track_state import TrackState


def _encode_jpg(img: np.ndarray, quality: int = 85) -> bytes:
    ok, buf = cv2.imencode(".jpg", img, [int(cv2.IMWRITE_JPEG_QUALITY), quality])
    if not ok:
        raise RuntimeError("cv2.imencode('.jpg') failed for candidate crop")
    return buf.tobytes()


class CandidateEmitter:
    """Persists temporary candidate crops in Redis (TTL 1800s) and emits `matches.candidate`."""

    def __init__(
        self,
        redis_client: Any,
        publisher: IEventPublisher,
        *,
        topic: str = "matches.candidate",
        crop_ttl_seconds: int = 1800,
    ) -> None:
        self._redis = redis_client
        self._publisher = publisher
        self._topic = topic
        self._ttl = crop_ttl_seconds

    def emit(
        self,
        *,
        case_id: str,
        track_id: str,
        camera_id: str,
        ts_ms: int,
        scores: dict[str, float],
        probability: float,
        band: Literal["low", "medium", "high"],
        modalities: list[Literal["face", "reid"]],
        model_version: str,
        explanation: dict[str, Any],
        track_state: TrackState | None,
        context_frames: list[np.ndarray] | None = None,
        evidence: dict[str, Any] | None = None,
        verification: VerificationEvidence | None = None,
    ) -> MatchesCandidateV1:
        event_id = uuid.uuid4()
        crop_keys: list[str] = []

        if track_state is not None:
            if track_state.best_faces:
                face_key = f"cand:{event_id}:face"
                self._redis.setex(
                    face_key, self._ttl, _encode_jpg(track_state.best_faces[0].crop)
                )
                crop_keys.append(face_key)
            if track_state.best_bodies:
                body_key = f"cand:{event_id}:body"
                self._redis.setex(
                    body_key, self._ttl, _encode_jpg(track_state.best_bodies[0].crop)
                )
                crop_keys.append(body_key)

        for idx, frame in enumerate((context_frames or [])[:3]):
            ctx_key = f"cand:{event_id}:ctx{idx}"
            self._redis.setex(ctx_key, self._ttl, _encode_jpg(frame))
            crop_keys.append(ctx_key)

        evt = MatchesCandidateV1(
            schemaVersion=1,
            eventId=event_id,
            ts=ts_ms,
            caseId=case_id,
            trackId=track_id,
            cameraId=camera_id,
            scores=MatchScores(
                face=float(scores.get("face", 0.0)),
                reid=float(scores.get("reid", 0.0)),
                temporal=float(scores.get("temporal", 0.0)),
                camera=float(scores.get("camera", 0.0)),
            ),
            probability=float(probability),
            band=band,
            modalities=modalities,
            modelVersion=model_version,
            explanation=explanation,
            cropKeys=crop_keys,
            evidence=evidence,
            verification=verification,
        )
        self._publisher.publish(self._topic, case_id, evt)
        return evt
