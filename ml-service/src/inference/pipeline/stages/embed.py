"""EmbedStage: runs scheduled face/body embeddings into in-memory TrackState."""

from __future__ import annotations

from typing import Any

import numpy as np

from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage
from src.models.contracts import IBodyEmbedder, IFaceEmbedder
from src.workers.pipeline.batcher import BatchItem, DynamicBatcher
from src.workers.pipeline.embed_schedule import EmbedSchedule
from src.workers.pipeline.track_state import TrackStateStore


class EmbedStage(Stage):
    """Schedules embeddings per track using EmbedSchedule + DynamicBatcher (no Pinecone)."""

    name = "embed"

    def __init__(
        self,
        schedule: EmbedSchedule,
        track_store: TrackStateStore,
        *,
        face_embedder: IFaceEmbedder | None = None,
        body_embedder: IBodyEmbedder | None = None,
        batcher: DynamicBatcher | None = None,
    ) -> None:
        self._schedule = schedule
        self._track_store = track_store
        self._face_embedder = face_embedder
        self._body_embedder = body_embedder
        self._batcher = batcher or DynamicBatcher(max_batch_size=16, max_wait_ms=20)

    def _run_batch(self, items: list[BatchItem]) -> None:
        face_items = [it for it in items if it.modality == "face"]
        body_items = [it for it in items if it.modality == "reid"]

        if face_items and self._face_embedder is not None:
            vecs = self._face_embedder.embed(np.stack([it.crop for it in face_items]))
            for it, vec in zip(face_items, vecs, strict=False):
                st = self._track_store.get(it.track_id)
                if st is not None:
                    st.last_face_emb = vec
                    st.last_embed_ts = it.ts_ms

        if body_items and self._body_embedder is not None:
            vecs = self._body_embedder.embed(np.stack([it.crop for it in body_items]))
            for it, vec in zip(body_items, vecs, strict=False):
                st = self._track_store.get(it.track_id)
                if st is not None:
                    st.last_body_emb = vec
                    st.last_embed_ts = it.ts_ms

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip"):
            return ctx

        updates: list[dict[str, Any]] = ctx.data.get("track_updates", [])
        embedded_tracks: list[str] = []

        for upd in updates:
            tid = str(upd["track_id"])
            state = self._track_store.get(tid)
            if state is None:
                continue
            gain = float(upd.get("quality_gain", 0.0))
            if not self._schedule.should_embed(state, ctx.ts_ms, gain):
                continue

            if state.best_faces and self._face_embedder is not None:
                self._batcher.add(BatchItem(tid, "face", state.best_faces[0].crop, ctx.ts_ms))
            if state.best_bodies and self._body_embedder is not None:
                self._batcher.add(BatchItem(tid, "reid", state.best_bodies[0].crop, ctx.ts_ms))
            state.last_embed_ts = ctx.ts_ms
            embedded_tracks.append(tid)

        ready = self._batcher.flush_all()
        if ready:
            self._run_batch(ready)

        ctx.data["embedded_tracks"] = embedded_tracks
        return ctx
