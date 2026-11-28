"""Offline ML feasibility pipeline harness (research-only, never imported by apps)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Literal, Protocol

from pydantic import BaseModel, Field


class IEmbedder(Protocol):
    name: str
    modality: Literal["face", "reid"]

    def embed_batch(self, crops: list[list[float]]) -> list[list[float]]:
        """Return L2-normalized embeddings for a batch of cropped images."""
        ...


class CropRecord(BaseModel):
    camera: str
    scenario: str
    track_id: str
    identity: str
    blur_var: float = Field(ge=0)
    width: int = Field(ge=1)
    height: int = Field(ge=1)
    yaw_deg: float
    occluded: bool
    face_detected: bool
    face_width: int = Field(ge=0, default=0)


class SpikeResult(BaseModel):
    camera_pair: tuple[str, str]
    modality: Literal["face", "reid"]
    auc: float = Field(ge=0.0, le=1.0)
    eer: float = Field(ge=0.0, le=1.0)
    same_mean: float
    diff_mean: float
    n_pairs: int = Field(ge=0)


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Offline ML feasibility clip runner")
    parser.add_argument("--manifest", type=Path, required=True, help="Path to frozen Phase 10 manifest.json")
    parser.add_argument("--out", type=Path, required=True, help="Scratch output directory")
    parser.add_argument("--fps", type=float, default=2.0, help="Frame sampling rate")
    args = parser.parse_args(argv[1:])

    if not args.manifest.is_file():
        print(
            f"BLOCKED: Manifest not found at {args.manifest}. Complete Phase 10 capture first.",
            file=sys.stderr,
        )
        return 2

    try:
        import cv2  # noqa: F401
        import ultralytics  # noqa: F401
    except ImportError as exc:
        print(
            f"BLOCKED: Missing runtime model dependency ({exc.name}). Install research/requirements.txt ML packages.",
            file=sys.stderr,
        )
        return 2

    args.out.mkdir(parents=True, exist_ok=True)
    print(f"Pipeline ready for manifest={args.manifest} fps={args.fps} out={args.out}")
    return 0


def log_spike_run(
    tracker: object,
    run_name: str,
    tags: dict[str, str],
    params: dict[str, object],
    metrics: dict[str, float],
    artifact_path: Path | None = None,
) -> str:
    """Log a Phase 11 spike run to any IExperimentTracker-compatible adapter."""
    run_id = tracker.start_run(run_name, tags)  # type: ignore[attr-defined]
    try:
        tracker.log_params(params)  # type: ignore[attr-defined]
        tracker.log_metrics(metrics)  # type: ignore[attr-defined]
        if artifact_path is not None and artifact_path.is_file():
            tracker.log_artifact(artifact_path)  # type: ignore[attr-defined]
        tracker.end_run("FINISHED")  # type: ignore[attr-defined]
    except Exception:
        tracker.end_run("FAILED")  # type: ignore[attr-defined]
        raise
    return str(run_id)


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
