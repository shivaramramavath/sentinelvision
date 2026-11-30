from __future__ import annotations

from typing import Sequence

import numpy as np


def compute_tracking_metrics(
    gt_tracks: Sequence[tuple[int, int]],
    pred_tracks: Sequence[tuple[int, int]],
    matched_pairs: int,
    id_switches: int = 0,
) -> dict[str, float]:
    """Compute MOTA and IDF1 from frame-level ground-truth and predicted track assignments."""
    n_gt = len(gt_tracks)
    n_pred = len(pred_tracks)
    if n_gt == 0:
        raise ValueError("gt_tracks must be non-empty")

    fn = max(0, n_gt - matched_pairs)
    fp = max(0, n_pred - matched_pairs)
    mota = 1.0 - (fn + fp + id_switches) / n_gt
    idf1 = (2.0 * matched_pairs) / max(1, n_gt + n_pred)
    return {"idf1": float(idf1), "mota": float(mota)}


def compute_live_operational_metrics(
    alert_latencies_ms: Sequence[float],
    false_alerts: int,
    camera_hours: float,
    total_review_seconds: float,
    true_candidates: int,
) -> dict[str, float]:
    """Compute p50/p95 time-to-alert, false alerts per camera-hour, and reviewer minutes."""
    lat = np.asarray(alert_latencies_ms, dtype=np.float64)
    p50 = float(np.percentile(lat, 50)) if len(lat) else 0.0
    p95 = float(np.percentile(lat, 95)) if len(lat) else 0.0
    fa_per_cam_hr = false_alerts / max(1e-9, camera_hours)
    rev_min = (total_review_seconds / 60.0) / max(1, true_candidates)
    return {
        "time_to_alert_p50_ms": p50,
        "time_to_alert_p95_ms": p95,
        "false_alerts_per_camera_hour": float(fa_per_cam_hr),
        "reviewer_minutes_per_true_candidate": float(rev_min),
    }
