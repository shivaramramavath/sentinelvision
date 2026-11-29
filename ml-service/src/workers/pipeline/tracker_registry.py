"""Per-camera ByteTrack tracker and LRU TrackerRegistry.

Ordering note:
Per-camera frame ordering relies on Kafka partitioning `frames.raw` by `cameraId`
so that one `ml-pipeline` consumer instance processes a camera's frames in order.
"""

from __future__ import annotations

from collections import OrderedDict
from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol, runtime_checkable

from src.models.contracts import Box


@dataclass(frozen=True)
class TrackedBox:
    track_id: str
    x1: float
    y1: float
    x2: float
    y2: float
    score: float


@runtime_checkable
class ITracker(Protocol):
    def update(self, detections: list[Box], ts: int) -> list[TrackedBox]: ...


@dataclass
class _InternalTrack:
    track_id: str
    box: Box
    vx: float
    vy: float
    last_ts: int
    missed: int = 0

    def predicted_box(self, dt_s: float) -> Box:
        dx = self.vx * dt_s
        dy = self.vy * dt_s
        return Box(
            x1=self.box.x1 + dx,
            y1=self.box.y1 + dy,
            x2=self.box.x2 + dx,
            y2=self.box.y2 + dy,
            score=self.box.score,
        )


def _iou(a: Box, b: Box) -> float:
    ix1 = max(a.x1, b.x1)
    iy1 = max(a.y1, b.y1)
    ix2 = min(a.x2, b.x2)
    iy2 = min(a.y2, b.y2)
    iw = max(0.0, ix2 - ix1)
    ih = max(0.0, iy2 - iy1)
    inter = iw * ih
    if inter <= 0.0:
        return 0.0
    area_a = max(1e-6, (a.x2 - a.x1) * (a.y2 - a.y1))
    area_b = max(1e-6, (b.x2 - b.x1) * (b.y2 - b.y1))
    return inter / (area_a + area_b - inter)


class ByteTrackTracker:
    """Two-stage ByteTrack IoU + constant-velocity tracker per camera."""

    def __init__(
        self,
        camera_id: str,
        *,
        track_thresh: float = 0.5,
        low_thresh: float = 0.1,
        match_thresh: float = 0.25,
        max_time_lost_ms: int = 5_000,
        gap_reset_ms: int = 30_000,
    ) -> None:
        self._camera_id = camera_id
        self._track_thresh = track_thresh
        self._low_thresh = low_thresh
        self._match_thresh = match_thresh
        self._max_time_lost_ms = max_time_lost_ms
        self._gap_reset_ms = gap_reset_ms
        self._tracks: dict[str, _InternalTrack] = {}
        self._next_seq = 0
        self._last_frame_ts: int | None = None

    def reset(self) -> None:
        self._tracks.clear()
        self._last_frame_ts = None

    def _match(
        self,
        track_ids: list[str],
        dets: list[Box],
        ts: int,
        min_iou: float,
    ) -> tuple[list[tuple[str, int]], list[str], list[int]]:
        if not track_ids or not dets:
            return [], list(track_ids), list(range(len(dets)))

        candidates: list[tuple[float, str, int]] = []
        for tid in track_ids:
            tr = self._tracks[tid]
            dt_s = max(0.0, (ts - tr.last_ts) / 1000.0)
            pred = tr.predicted_box(dt_s)
            for idx, det in enumerate(dets):
                score = _iou(pred, det)
                if score >= min_iou:
                    candidates.append((score, tid, idx))

        candidates.sort(key=lambda x: x[0], reverse=True)
        matched: list[tuple[str, int]] = []
        used_tracks: set[str] = set()
        used_dets: set[int] = set()
        for _score, tid, idx in candidates:
            if tid in used_tracks or idx in used_dets:
                continue
            used_tracks.add(tid)
            used_dets.add(idx)
            matched.append((tid, idx))

        unmatched_tracks = [tid for tid in track_ids if tid not in used_tracks]
        unmatched_dets = [i for i in range(len(dets)) if i not in used_dets]
        return matched, unmatched_tracks, unmatched_dets

    def _update_track(self, tid: str, det: Box, ts: int) -> None:
        tr = self._tracks[tid]
        dt_s = max(0.001, (ts - tr.last_ts) / 1000.0)
        old_cx = 0.5 * (tr.box.x1 + tr.box.x2)
        old_cy = 0.5 * (tr.box.y1 + tr.box.y2)
        new_cx = 0.5 * (det.x1 + det.x2)
        new_cy = 0.5 * (det.y1 + det.y2)
        tr.vx = 0.5 * tr.vx + 0.5 * ((new_cx - old_cx) / dt_s)
        tr.vy = 0.5 * tr.vy + 0.5 * ((new_cy - old_cy) / dt_s)
        tr.box = det
        tr.last_ts = ts
        tr.missed = 0

    def update(self, detections: list[Box], ts: int) -> list[TrackedBox]:
        if self._last_frame_ts is not None and (ts - self._last_frame_ts) > self._gap_reset_ms:
            self.reset()
        self._last_frame_ts = ts

        high_dets = [d for d in detections if d.score >= self._track_thresh]
        low_dets = [d for d in detections if self._low_thresh <= d.score < self._track_thresh]

        all_track_ids = list(self._tracks.keys())
        matched_high, unmatched_tracks, unmatched_high_dets = self._match(
            all_track_ids, high_dets, ts, self._match_thresh
        )
        for tid, det_idx in matched_high:
            self._update_track(tid, high_dets[det_idx], ts)

        # Stage 2 (ByteTrack): recover occluded tracks with low-score detections.
        active_unmatched = [tid for tid in unmatched_tracks if self._tracks[tid].missed == 0]
        matched_low, remaining_active, _ = self._match(
            active_unmatched, low_dets, ts, max(0.2, self._match_thresh)
        )
        for tid, det_idx in matched_low:
            self._update_track(tid, low_dets[det_idx], ts)

        still_unmatched = set(unmatched_tracks) - {tid for tid, _ in matched_low}
        del remaining_active
        for tid in still_unmatched:
            self._tracks[tid].missed += 1

        # Retire expired tracks.
        for tid in list(self._tracks.keys()):
            if (ts - self._tracks[tid].last_ts) > self._max_time_lost_ms:
                del self._tracks[tid]

        # Spawn new tracks for unmatched high-confidence detections.
        results: list[TrackedBox] = []
        for tid, det_idx in matched_high:
            d = high_dets[det_idx]
            results.append(TrackedBox(tid, d.x1, d.y1, d.x2, d.y2, d.score))
        for tid, det_idx in matched_low:
            d = low_dets[det_idx]
            results.append(TrackedBox(tid, d.x1, d.y1, d.x2, d.y2, d.score))

        for det_idx in unmatched_high_dets:
            self._next_seq += 1
            tid = f"{self._camera_id}-{self._next_seq}"
            d = high_dets[det_idx]
            self._tracks[tid] = _InternalTrack(track_id=tid, box=d, vx=0.0, vy=0.0, last_ts=ts)
            results.append(TrackedBox(tid, d.x1, d.y1, d.x2, d.y2, d.score))

        return results


class TrackerRegistry:
    """LRU registry holding one ITracker instance per cameraId."""

    def __init__(
        self,
        *,
        max_trackers: int = 128,
        tracker_factory: Callable[[str], ITracker] | None = None,
    ) -> None:
        self._max_trackers = max(1, max_trackers)
        self._factory = tracker_factory or (lambda cam_id: ByteTrackTracker(cam_id))
        self._trackers: OrderedDict[str, ITracker] = OrderedDict()

    def get_or_create(self, camera_id: str) -> ITracker:
        if camera_id in self._trackers:
            self._trackers.move_to_end(camera_id)
            return self._trackers[camera_id]

        if len(self._trackers) >= self._max_trackers:
            self._trackers.popitem(last=False)

        tracker = self._factory(camera_id)
        self._trackers[camera_id] = tracker
        return tracker

    def camera_ids(self) -> list[str]:
        return list(self._trackers.keys())

    def remove(self, camera_id: str) -> None:
        self._trackers.pop(camera_id, None)
