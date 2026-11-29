"""PublishStage: emits schema-validated `tracks.updated` events keyed by cameraId."""

from __future__ import annotations

import uuid
from typing import Any

from src.core.types.events import BBox, TracksUpdatedV1
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage
from src.infrastructure.kafka_producer import IEventPublisher
from src.workers.pipeline.tracker_registry import TrackedBox


class PublishStage(Stage):
    """Publishes `tracks.updated` events; crops remain strictly in process memory."""

    name = "publish"

    def __init__(self, publisher: IEventPublisher, *, topic: str = "tracks.updated") -> None:
        self._publisher = publisher
        self._topic = topic

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip"):
            ctx.data["published_tracks"] = []
            return ctx

        updates: list[dict[str, Any]] = ctx.data.get("track_updates", [])
        frame_seq = int(ctx.data.get("frame_seq", 0))
        published: list[TracksUpdatedV1] = []

        for upd in updates:
            tb: TrackedBox = upd["bbox"]
            evt = TracksUpdatedV1(
                schemaVersion=1,
                eventId=uuid.uuid4(),
                ts=ctx.ts_ms,
                cameraId=ctx.camera_id,
                trackId=str(upd["track_id"]),
                frameSeq=frame_seq,
                bbox=BBox(
                    x=float(tb.x1),
                    y=float(tb.y1),
                    w=max(1.0, float(tb.x2 - tb.x1)),
                    h=max(1.0, float(tb.y2 - tb.y1)),
                ),
                confidence=min(1.0, max(0.0, float(tb.score))),
                hasFace=bool(upd.get("has_face", False)),
                quality=min(1.0, max(0.0, float(upd.get("quality", 0.0)))),
            )
            self._publisher.publish(self._topic, ctx.camera_id, evt)
            published.append(evt)

        ctx.data["published_tracks"] = published
        return ctx
