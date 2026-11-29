"""EmitStage: emits corroborated candidates with Redis crops and Kafka event."""

from __future__ import annotations

from src.inference.matching.emitter import CandidateEmitter
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage
from src.workers.pipeline.track_state import TrackStateStore


class EmitStage(Stage):
    name = "emit"

    def __init__(
        self,
        emitter: CandidateEmitter,
        track_store: TrackStateStore,
        *,
        model_version: str = "fusion@1",
    ) -> None:
        self._emitter = emitter
        self._track_store = track_store
        self._model_version = model_version

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip"):
            ctx.data["emitted_candidates"] = []
            return ctx

        emitted = []
        context_frames = [ctx.frame] if ctx.frame is not None else []
        for cand in ctx.data.get("corroborated_candidates", []):
            tid = str(cand["trackId"])
            state = self._track_store.get(tid)
            evt = self._emitter.emit(
                case_id=str(cand["caseId"]),
                track_id=tid,
                camera_id=ctx.camera_id,
                ts_ms=ctx.ts_ms,
                scores=dict(cand.get("scores", {})),
                probability=float(cand.get("probability", 0.0)),
                band=cand["band"],
                modalities=list(cand.get("modalities", ["reid"])),
                model_version=str(cand.get("modelVersion", self._model_version)),
                explanation=dict(cand.get("explanation", {})),
                track_state=state,
                context_frames=context_frames,
                evidence=cand.get("evidence"),
            )
            emitted.append(evt)

        ctx.data["emitted_candidates"] = emitted
        return ctx
