"""CorroborationStage: filters match_results through CorroborationPolicy."""

from __future__ import annotations

from typing import Any

from src.inference.matching.corroboration import CorroborationPolicy, FrameHit
from src.inference.matching.thresholds import Band, IThresholdStrategy
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage
from src.workers.pipeline.track_state import TrackStateStore


class CorroborationStage(Stage):
    name = "corroborate"

    def __init__(
        self,
        thresholds: IThresholdStrategy,
        corroboration: CorroborationPolicy,
        track_store: TrackStateStore,
    ) -> None:
        self._thresholds = thresholds
        self._corroboration = corroboration
        self._track_store = track_store

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip"):
            ctx.data["corroborated_candidates"] = []
            return ctx

        ready: list[dict[str, Any]] = []
        for item in ctx.data.get("match_results", []):
            prob = float(item.get("probability", 0.0))
            modalities = set(item.get("modalities", []))
            band: Band = self._thresholds.band(prob, modalities, ctx.camera_id)
            if band == "below":
                continue

            tid = str(item["trackId"])
            cid = str(item["caseId"])
            st = self._track_store.get(tid)
            q_face = st.best_faces[0].quality if (st and st.best_faces) else 0.0
            q_body = st.best_bodies[0].quality if (st and st.best_bodies) else 0.0

            hit = FrameHit(
                ts_ms=ctx.ts_ms,
                band=band,
                modalities=modalities,
                face_quality=q_face,
                body_quality=q_body,
            )
            if self._corroboration.update((tid, cid), hit):
                enriched = dict(item)
                enriched["band"] = band
                ready.append(enriched)

        ctx.data["corroborated_candidates"] = ready
        return ctx
