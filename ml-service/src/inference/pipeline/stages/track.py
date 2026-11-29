"""TrackStage: updates per-camera tracker with detected person boxes."""

from __future__ import annotations

from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage
from src.workers.pipeline.tracker_registry import TrackerRegistry


class TrackStage(Stage):
    """Associates person detections across frames using per-camera ITracker."""

    name = "track"

    def __init__(self, registry: TrackerRegistry) -> None:
        self._registry = registry

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip") or ctx.frame is None:
            ctx.data["tracked_boxes"] = []
            return ctx

        detections = ctx.data.get("person_boxes", [])
        tracker = self._registry.get_or_create(ctx.camera_id)
        ctx.data["tracked_boxes"] = tracker.update(detections, ctx.ts_ms)
        return ctx
