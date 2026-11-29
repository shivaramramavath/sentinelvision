"""Multi-stream load test harness recording fps, consumer lag, and capture-to-candidate p95."""

from __future__ import annotations

import csv
import time
from collections.abc import Callable
from pathlib import Path

import numpy as np
from pydantic import BaseModel, Field

from src.inference.perf.memory import _current_cuda_mb
from src.inference.perf.profiler import StageBudget, StageProfiler
from src.inference.pipeline.context import PipelineContext


class CapacityReport(BaseModel):
    cameras: int = Field(ge=1)
    fps_per_camera: float = Field(gt=0)
    gpu: str = Field(min_length=1)
    p95_capture_to_candidate_ms: float = Field(ge=0)
    gpu_mem_gb: float = Field(ge=0)


class LoadTestResult(BaseModel):
    cameras: int
    frames_processed: int
    elapsed_s: float
    achieved_fps: float
    consumer_lag: int
    p50_capture_to_candidate_ms: float
    p95_capture_to_candidate_ms: float
    stage_summary: dict[str, StageBudget]
    report: CapacityReport


def _detect_gpu_name() -> str:
    try:
        import torch

        if torch.cuda.is_available():
            return str(torch.cuda.get_device_name(0))
    except ImportError:
        pass
    return "cpu"


class StreamLoadTester:
    """Replays N camera streams through a pipeline callable and computes CapacityReport."""

    def __init__(
        self,
        process_frame: Callable[[PipelineContext], PipelineContext],
        *,
        fps_per_camera: float = 2.0,
        gpu_name: str | None = None,
    ) -> None:
        self._process_frame = process_frame
        self._fps_per_camera = fps_per_camera
        self._gpu_name = gpu_name or _detect_gpu_name()

    def run_for_cameras(
        self,
        cameras: int,
        *,
        frames_per_camera: int = 20,
        frame_shape: tuple[int, int, int] = (240, 320, 3),
    ) -> LoadTestResult:
        profiler = StageProfiler()
        e2e_latencies_ms: list[float] = []
        frame = np.zeros(frame_shape, dtype=np.uint8)

        wall_start = time.perf_counter()
        processed = 0
        for frame_idx in range(frames_per_camera):
            for cam_idx in range(cameras):
                cam_id = f"cam-{cam_idx + 1}"
                ts_ms = int(time.time() * 1000) + frame_idx * int(1000 / self._fps_per_camera)
                ctx = PipelineContext(
                    event_id=f"evt-{cam_id}-{frame_idx}",
                    camera_id=cam_id,
                    ts_ms=ts_ms,
                    frame=frame,
                )
                t0 = time.perf_counter()
                out = self._process_frame(ctx)
                elapsed_ms = (time.perf_counter() - t0) * 1000.0
                e2e_latencies_ms.append(elapsed_ms)
                for stage_name, stage_ms in out.timings_ms.items():
                    profiler.record(stage_name, stage_ms)
                processed += 1

        elapsed_s = max(1e-6, time.perf_counter() - wall_start)
        achieved_fps = round(processed / elapsed_s, 3)
        arr = np.asarray(e2e_latencies_ms, dtype=np.float64)
        p50_ms = round(float(np.percentile(arr, 50)), 3)
        p95_ms = round(float(np.percentile(arr, 95)), 3)
        gpu_mem_gb = round(_current_cuda_mb() / 1024.0, 4)

        target_total_fps = cameras * self._fps_per_camera
        lag = max(0, int(round((target_total_fps - achieved_fps) * elapsed_s)))

        report = CapacityReport(
            cameras=cameras,
            fps_per_camera=round(achieved_fps / cameras, 3),
            gpu=self._gpu_name,
            p95_capture_to_candidate_ms=p95_ms,
            gpu_mem_gb=gpu_mem_gb,
        )
        return LoadTestResult(
            cameras=cameras,
            frames_processed=processed,
            elapsed_s=round(elapsed_s, 4),
            achieved_fps=achieved_fps,
            consumer_lag=lag,
            p50_capture_to_candidate_ms=p50_ms,
            p95_capture_to_candidate_ms=p95_ms,
            stage_summary=profiler.summarize(),
            report=report,
        )

    def run_sweep(
        self,
        camera_counts: list[int] | None = None,
        *,
        frames_per_camera: int = 20,
    ) -> list[LoadTestResult]:
        counts = camera_counts or [1, 2, 4, 8]
        return [
            self.run_for_cameras(n, frames_per_camera=frames_per_camera) for n in counts
        ]


def write_benchmark_csv(results: list[LoadTestResult], output_path: Path | str) -> Path:
    out = Path(output_path)
    out.parent.mkdir(parents=True, exist_ok=True)
    with out.open("w", newline="", encoding="utf-8") as fh:
        writer = csv.writer(fh)
        writer.writerow(
            [
                "cameras",
                "frames_processed",
                "elapsed_s",
                "achieved_fps",
                "consumer_lag",
                "p50_capture_to_candidate_ms",
                "p95_capture_to_candidate_ms",
                "gpu",
                "gpu_mem_gb",
            ]
        )
        for r in results:
            writer.writerow(
                [
                    r.cameras,
                    r.frames_processed,
                    r.elapsed_s,
                    r.achieved_fps,
                    r.consumer_lag,
                    r.p50_capture_to_candidate_ms,
                    r.p95_capture_to_candidate_ms,
                    r.report.gpu,
                    r.report.gpu_mem_gb,
                ]
            )
    return out
