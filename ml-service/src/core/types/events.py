from __future__ import annotations

from typing import Any, Literal

from pydantic import UUID4, BaseModel, ConfigDict, Field, StrictInt


class EventEnvelope(BaseModel):
    model_config = ConfigDict(extra="forbid")

    schemaVersion: Literal[1]
    eventId: UUID4
    ts: StrictInt = Field(ge=0)


class FramesRawV1(EventEnvelope):
    cameraId: str = Field(min_length=1)
    seq: StrictInt = Field(ge=0)
    redisKey: str = Field(min_length=1)
    width: StrictInt = Field(ge=1)
    height: StrictInt = Field(ge=1)


class BBox(BaseModel):
    model_config = ConfigDict(extra="forbid")

    x: float
    y: float
    w: float = Field(gt=0)
    h: float = Field(gt=0)


class TracksUpdatedV1(EventEnvelope):
    cameraId: str = Field(min_length=1)
    trackId: str = Field(min_length=1)
    frameSeq: StrictInt = Field(ge=0)
    bbox: BBox
    confidence: float = Field(ge=0, le=1)
    hasFace: bool | None = None
    quality: float | None = Field(default=None, ge=0, le=1)


class MatchScores(BaseModel):
    model_config = ConfigDict(extra="forbid")

    face: float = Field(ge=0, le=1)
    reid: float = Field(ge=0, le=1)
    temporal: float = Field(ge=0, le=1)
    camera: float = Field(ge=0, le=1)


class TrailEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid")

    prevSightingId: str | None = None
    faceSim: float | None = None
    reidSim: float | None = None
    elapsedSec: StrictInt | None = None
    bodyTrusted: bool = False


class VerificationEvidence(BaseModel):
    model_config = ConfigDict(extra="forbid")

    runnerUpMargin: float = 0.0
    framesAboveThreshold: StrictInt = Field(default=0, ge=0)
    conflicts: list[str] = Field(default_factory=list)
    trail: TrailEvidence | None = None
    quality: dict[str, float] = Field(default_factory=dict)


class MatchesCandidateV1(EventEnvelope):
    caseId: str = Field(min_length=1)
    trackId: str = Field(min_length=1)
    cameraId: str = Field(min_length=1)
    scores: MatchScores
    probability: float = Field(ge=0, le=1)
    band: Literal["low", "medium", "high"]
    modalities: list[Literal["face", "reid"]] = Field(min_length=1)
    modelVersion: str = Field(min_length=1)
    explanation: dict[str, Any] | None = None
    cropKeys: list[str] | None = None
    evidence: dict[str, Any] | None = None
    verification: VerificationEvidence | None = None


class CandidatesEmittedV1(EventEnvelope):
    candidateId: str = Field(min_length=1)
    caseId: str = Field(min_length=1)
    cameraId: str = Field(min_length=1)
    trackId: str = Field(min_length=1)
    decision: Literal["AUTO_ACCEPT", "NEEDS_HUMAN", "DISCARD"]
    probability: float = Field(ge=0, le=1)


class CameraEventsV1(EventEnvelope):
    cameraId: str = Field(min_length=1)
    eventType: Literal["ONLINE", "OFFLINE", "CONFIG_UPDATED", "CONSENT_CHANGED"]


class AuditEventsV1(EventEnvelope):
    actorId: str = Field(min_length=1)
    action: str = Field(min_length=1)
    resourceType: str = Field(min_length=1)
    resourceId: str = Field(min_length=1)
    metadata: dict[str, Any] | None = None


EVENT_MODELS: dict[str, type[EventEnvelope]] = {
    "frames.raw.v1": FramesRawV1,
    "frames.raw": FramesRawV1,
    "tracks.updated.v1": TracksUpdatedV1,
    "tracks.updated": TracksUpdatedV1,
    "matches.candidate.v1": MatchesCandidateV1,
    "matches.candidate": MatchesCandidateV1,
    "candidates.emitted.v1": CandidatesEmittedV1,
    "candidates.emitted": CandidatesEmittedV1,
    "camera.events.v1": CameraEventsV1,
    "camera.events": CameraEventsV1,
    "audit.events.v1": AuditEventsV1,
    "audit.events": AuditEventsV1,
}


def validate_event(topic: str, payload: dict[str, Any]) -> EventEnvelope:
    model = EVENT_MODELS.get(topic)
    if model is None and topic.startswith("test."):
        parts = topic.split(".", 2)
        if len(parts) == 3:
            model = EVENT_MODELS.get(parts[2])
    if model is None:
        raise ValueError(f"Unknown event topic: {topic}")
    return model.model_validate(payload)
