"""Records shadow-mode comparison results without emitting candidates."""

from __future__ import annotations

from collections import defaultdict

from pydantic import BaseModel


class ShadowResult(BaseModel):
    crop_id: str
    camera_id: str = "default"
    candidate_version: str = "candidate"
    active_score: float
    candidate_score: float
    agree: bool
    would_emit: bool = False
    active_emit: bool = False


class DailyShadowAggregate(BaseModel):
    candidate_version: str
    total: int
    agreement_rate: float
    score_delta_mean: float
    would_emit: int
    active_emit: int
    per_camera: dict[str, dict[str, float | int]]


class ShadowRecorder:
    """In-memory / pluggable buffer for shadow comparison telemetry."""

    def __init__(self) -> None:
        self._results: list[ShadowResult] = []

    def record(self, result: ShadowResult) -> None:
        self._results.append(result)

    def results(self) -> list[ShadowResult]:
        return list(self._results)

    def aggregate(self, candidate_version: str) -> DailyShadowAggregate:
        items = [r for r in self._results if r.candidate_version == candidate_version]
        if not items:
            return DailyShadowAggregate(
                candidate_version=candidate_version,
                total=0,
                agreement_rate=1.0,
                score_delta_mean=0.0,
                would_emit=0,
                active_emit=0,
                per_camera={},
            )

        agreements = sum(1 for r in items if r.agree)
        deltas = [r.candidate_score - r.active_score for r in items]
        would_emit = sum(1 for r in items if r.would_emit)
        active_emit = sum(1 for r in items if r.active_emit)

        by_cam: dict[str, list[ShadowResult]] = defaultdict(list)
        for r in items:
            by_cam[r.camera_id].append(r)

        per_camera: dict[str, dict[str, float | int]] = {}
        for cam, cam_items in by_cam.items():
            cam_agree = sum(1 for r in cam_items if r.agree)
            per_camera[cam] = {
                "total": len(cam_items),
                "agreementRate": round(cam_agree / len(cam_items), 6),
                "wouldEmit": sum(1 for r in cam_items if r.would_emit),
                "activeEmit": sum(1 for r in cam_items if r.active_emit),
            }

        return DailyShadowAggregate(
            candidate_version=candidate_version,
            total=len(items),
            agreement_rate=round(agreements / len(items), 6),
            score_delta_mean=round(sum(deltas) / len(deltas), 6),
            would_emit=would_emit,
            active_emit=active_emit,
            per_camera=per_camera,
        )
