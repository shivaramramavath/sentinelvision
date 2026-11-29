"""GateStage: runs face/body gate chains, sets mask flag `mf`, updates TrackState."""

from __future__ import annotations

from typing import Any

import numpy as np

from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.gate.chain import GateChain
from src.inference.pipeline.stage import Stage
from src.models.contracts import FaceDet, IPoseEstimator
from src.prediction.services.pose_binner import PoseBinner
from src.workers.pipeline.track_state import CropRecord, TrackStateStore
from src.workers.pipeline.tracker_registry import TrackedBox


def _clip_crop(frame: np.ndarray, x1: float, y1: float, x2: float, y2: float) -> np.ndarray | None:
    h, w = frame.shape[:2]
    ix1 = max(0, min(w - 1, int(round(x1))))
    iy1 = max(0, min(h - 1, int(round(y1))))
    ix2 = max(0, min(w, int(round(x2))))
    iy2 = max(0, min(h, int(round(y2))))
    if ix2 <= ix1 or iy2 <= iy1:
        return None
    return frame[iy1:iy2, ix1:ix2]


def _match_face(person_box: TrackedBox, faces: list[FaceDet]) -> FaceDet | None:
    for face in faces:
        cx = 0.5 * (face.x1 + face.x2)
        cy = 0.5 * (face.y1 + face.y2)
        if person_box.x1 <= cx <= person_box.x2 and person_box.y1 <= cy <= person_box.y2:
            return face
    return None


class GateStage(Stage):
    """Evaluates face and body quality gates, sets `mf`, and updates in-memory TrackState."""

    name = "gate"

    def __init__(
        self,
        face_gate: GateChain,
        body_gate: GateChain,
        track_store: TrackStateStore,
        *,
        pose_estimator: IPoseEstimator | None = None,
    ) -> None:
        self._face_gate = face_gate
        self._body_gate = body_gate
        self._track_store = track_store
        self._pose_estimator = pose_estimator
        self._pose_binner = PoseBinner()

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip") or ctx.frame is None:
            ctx.data["track_updates"] = []
            return ctx

        tracked: list[TrackedBox] = ctx.data.get("tracked_boxes", [])
        faces: list[FaceDet] = ctx.data.get("face_boxes", [])
        updates: list[dict[str, Any]] = []

        for tb in tracked:
            state = self._track_store.get_or_create(ctx.camera_id, tb.track_id, ctx.ts_ms)
            prev_best = state.best_quality()

            body_crop = _clip_crop(ctx.frame, tb.x1, tb.y1, tb.x2, tb.y2)
            body_quality = 0.0
            if body_crop is not None:
                body_meta: dict[str, Any] = {"person_score": tb.score}
                if self._pose_estimator is not None:
                    pose = self._pose_estimator.estimate(body_crop)
                    body_meta["pose"] = pose
                body_res = self._body_gate.evaluate(body_crop, body_meta)
                body_quality = float(body_res.quality)
                if body_res.passed:
                    state.add_body_crop(
                        CropRecord(
                            crop=body_crop,
                            quality=body_quality,
                            ts_ms=ctx.ts_ms,
                            mf=False,
                        )
                    )

            matched_face = _match_face(tb, faces)
            has_face = matched_face is not None
            face_quality = 0.0
            mf = False
            if matched_face is not None:
                face_crop = _clip_crop(
                    ctx.frame,
                    matched_face.x1,
                    matched_face.y1,
                    matched_face.x2,
                    matched_face.y2,
                )
                if face_crop is not None:
                    face_res = self._face_gate.evaluate(
                        face_crop,
                        {
                            "yaw": matched_face.yaw,
                            "det_score": matched_face.score,
                        },
                    )
                    face_quality = float(face_res.quality)
                    mf = (
                        "face_occluded" in face_res.reasons
                        or float(face_res.values.get("occlusion", 0.0)) > 0.5
                    )
                    if face_res.passed:
                        state.add_face_crop(
                            CropRecord(
                                crop=face_crop,
                                quality=face_quality,
                                ts_ms=ctx.ts_ms,
                                mf=mf,
                                pose_bin=self._pose_binner.bin_face(
                                    matched_face.yaw, matched_face.pitch
                                ),
                            )
                        )

            frame_quality = max(face_quality, body_quality, tb.score)
            quality_gain = (
                (state.best_quality() - prev_best) / max(1e-6, prev_best)
                if prev_best > 0.0
                else (1.0 if state.best_quality() > 0.0 else 0.0)
            )
            updates.append(
                {
                    "track_id": tb.track_id,
                    "bbox": tb,
                    "has_face": has_face,
                    "quality": min(1.0, max(0.0, frame_quality)),
                    "mf": mf,
                    "quality_gain": max(0.0, quality_gain),
                }
            )

        ctx.data["track_updates"] = updates
        return ctx
