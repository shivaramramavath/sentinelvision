"""EmitStage: emits corroborated candidates with Redis crops and Kafka event."""

from __future__ import annotations

import time

from src.inference.matching.emitter import CandidateEmitter
from src.inference.monitoring.metrics import (
    DEFAULT_PREDICTION_METRICS,
    PredictionMetricsRecorder,
)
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
        metrics: PredictionMetricsRecorder | None = None,
    ) -> None:
        self._emitter = emitter
        self._track_store = track_store
        self._model_version = model_version
        self._metrics = metrics or DEFAULT_PREDICTION_METRICS

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip"):
            ctx.data["emitted_candidates"] = []
            return ctx

        start = time.perf_counter()
        emitted = []
        context_frames = [ctx.frame] if ctx.frame is not None else []
        for cand in ctx.data.get("corroborated_candidates", []):
            tid = str(cand["trackId"])
            state = self._track_store.get(tid)
            ver = str(cand.get("modelVersion", self._model_version))
            evt = self._emitter.emit(
                case_id=str(cand["caseId"]),
                track_id=tid,
                camera_id=ctx.camera_id,
                ts_ms=ctx.ts_ms,
                scores=dict(cand.get("scores", {})),
                probability=float(cand.get("probability", 0.0)),
                band=cand["band"],
                modalities=list(cand.get("modalities", ["reid"])),
                model_version=ver,
                explanation=dict(cand.get("explanation", {})),
                track_state=state,
                context_frames=context_frames,
                evidence=cand.get("evidence"),
            )
            self._metrics.record_prediction(
                ver, str(cand["band"]), time.perf_counter() - start
            )
            emitted.append(evt)

        ctx.data["emitted_candidates"] = emitted
        return ctx
