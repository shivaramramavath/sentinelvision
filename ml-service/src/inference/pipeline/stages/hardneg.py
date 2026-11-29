"""HardNegativeStage: suppresses/penalises look-alikes before corroboration."""

from __future__ import annotations

from typing import Any

from src.inference.matching.hard_negatives import HardNegativeFilter
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage
from src.workers.pipeline.track_state import TrackStateStore


class HardNegativeStage(Stage):
    name = "hardneg"

    def __init__(
        self,
        hardneg_filter: HardNegativeFilter,
        track_store: TrackStateStore,
    ) -> None:
        self._filter = hardneg_filter
        self._track_store = track_store

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip"):
            return ctx

        kept: list[dict[str, Any]] = []
        for item in ctx.data.get("match_results", []):
            state = self._track_store.get(str(item["trackId"]))
            reid_score_obj = item.get("reid")
            raw_reid = float(reid_score_obj.score) if reid_score_obj is not None else 0.0
            res = self._filter.evaluate(
                str(item["caseId"]),
                state.last_body_emb if state is not None else None,
                raw_reid,
            )
            if res.suppressed:
                continue
            updated = dict(item)
            updated["hardneg"] = res
            updated["adjustedReid"] = res.adjusted_reid
            kept.append(updated)

        ctx.data["match_results"] = kept
        return ctx
