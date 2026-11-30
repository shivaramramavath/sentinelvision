"""ShadowRunner: runs candidate model alongside active model, never emitting."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any, Protocol

from src.inference.shadow.recorder import ShadowRecorder, ShadowResult


class IShadowRunner(Protocol):
    def run(
        self,
        crop: Any,
        *,
        crop_id: str = "",
        camera_id: str = "default",
        active_score: float = 0.0,
    ) -> ShadowResult: ...


class ShadowRunner:
    """Evaluates a candidate scorer in shadow mode; never writes vectors or emits."""

    emits_candidates: bool = False
    writes_vectors: bool = False

    def __init__(
        self,
        candidate_version: str,
        score_fn: Callable[[Any], float],
        recorder: ShadowRecorder | None = None,
        *,
        emit_threshold: float = 0.7,
    ) -> None:
        self._candidate_version = candidate_version
        self._score_fn = score_fn
        self._recorder = recorder or ShadowRecorder()
        self._emit_threshold = emit_threshold

    def run(
        self,
        crop: Any,
        *,
        crop_id: str = "",
        camera_id: str = "default",
        active_score: float = 0.0,
    ) -> ShadowResult:
        cand_score = float(self._score_fn(crop))
        active_emit = active_score >= self._emit_threshold
        would_emit = cand_score >= self._emit_threshold
        result = ShadowResult(
            crop_id=crop_id,
            camera_id=camera_id,
            candidate_version=self._candidate_version,
            active_score=float(active_score),
            candidate_score=cand_score,
            agree=(active_emit == would_emit),
            would_emit=would_emit,
            active_emit=active_emit,
        )
        self._recorder.record(result)
        return result
