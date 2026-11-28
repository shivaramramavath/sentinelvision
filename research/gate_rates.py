"""Draft quality gate pass-rate analyzer for Phase 11 feasibility spike."""

from __future__ import annotations

import csv
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

from research.pipeline import CropRecord


@dataclass(frozen=True)
class DraftGateConfig:
    min_blur_var: float = 60.0
    min_body_height: int = 96
    max_abs_yaw_deg: float = 45.0
    min_face_width: int = 40


def passes_body_gate(crop: CropRecord, cfg: DraftGateConfig) -> bool:
    return (
        not crop.occluded
        and crop.blur_var >= cfg.min_blur_var
        and crop.height >= cfg.min_body_height
    )


def passes_face_gate(crop: CropRecord, cfg: DraftGateConfig) -> bool:
    return (
        passes_body_gate(crop, cfg)
        and crop.face_detected
        and crop.face_width >= cfg.min_face_width
        and abs(crop.yaw_deg) <= cfg.max_abs_yaw_deg
    )


def compute_gate_rates(
    crops: list[CropRecord],
    cfg: DraftGateConfig = DraftGateConfig(),
) -> list[dict[str, str | int | float]]:
    grouped: dict[tuple[str, str], list[CropRecord]] = defaultdict(list)
    for crop in crops:
        grouped[(crop.camera, crop.scenario)].append(crop)

    rows: list[dict[str, str | int | float]] = []
    for (camera, scenario), items in sorted(grouped.items()):
        total = len(items)
        body_pass = sum(1 for c in items if passes_body_gate(c, cfg))
        face_pass = sum(1 for c in items if passes_face_gate(c, cfg))
        tracks = {c.track_id for c in items}
        tracks_with_face = {c.track_id for c in items if passes_face_gate(c, cfg)}
        rows.append(
            {
                "camera": camera,
                "scenario": scenario,
                "total_crops": total,
                "body_pass_rate": round(body_pass / total, 4) if total else 0.0,
                "face_pass_rate": round(face_pass / total, 4) if total else 0.0,
                "tracks_total": len(tracks),
                "tracks_with_usable_face_rate": (
                    round(len(tracks_with_face) / len(tracks), 4) if tracks else 0.0
                ),
            }
        )
    return rows


def write_gate_rates_csv(rows: list[dict[str, str | int | float]], out_csv: Path) -> None:
    out_csv.parent.mkdir(parents=True, exist_ok=True)
    fieldnames = [
        "camera",
        "scenario",
        "total_crops",
        "body_pass_rate",
        "face_pass_rate",
        "tracks_total",
        "tracks_with_usable_face_rate",
    ]
    with out_csv.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.DictWriter(fh, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)
