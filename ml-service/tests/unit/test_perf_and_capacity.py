"""Unit tests for Phase 41: profiling, dynamic batcher, backends, parity, memory, and loadtest."""

from __future__ import annotations

import numpy as np
import pytest

from src.inference.perf.backends import create_inference_backend
from src.inference.perf.backends.torch_backend import TorchBackend
from src.inference.perf.batcher import DynamicBatcher
from src.inference.perf.loadtest import StreamLoadTester, write_benchmark_csv
from src.inference.perf.memory import MemoryLeakChecker, configure_gpu_memory_fraction
from src.inference.perf.parity_check import check_embedding_parity
from src.inference.perf.profiler import (
    CAPTURE_TO_ALERT_P95_BUDGET_MS,
    StageProfiler,
)
from src.inference.pipeline.context import PipelineContext
from src.workers.pipeline.track_state import CropRecord, TrackStateStore


def test_stage_profiler_and_budget_sum() -> None:
    profiler = StageProfiler()
    assert profiler.total_p95_budget_ms() < CAPTURE_TO_ALERT_P95_BUDGET_MS

    for val in [10.0, 12.0, 14.0, 20.0]:
        profiler.record("frame_load", val)
    summary = profiler.summarize()
    assert "frame_load" in summary
    assert summary["frame_load"].p50_ms == pytest.approx(13.0, abs=0.5)
    assert profiler.check_budgets() == []

    profiler.record("frame_load", 100.0)
    profiler.record("frame_load", 120.0)
    assert len(profiler.check_budgets()) == 1


def test_dynamic_batcher_submit_and_flush() -> None:
    seen_batches: list[int] = []

    def worker(items: list[np.ndarray]) -> list[np.ndarray]:
        seen_batches.append(len(items))
        return [x * 2.0 for x in items]

    batcher = DynamicBatcher(worker, max_batch_size=4, max_wait_ms=20, fp16=False)
    try:
        futs = [batcher.submit(np.array([i], dtype=np.float32)) for i in range(6)]
        results = [float(f.result(timeout=2.0)[0]) for f in futs]
        assert results == [0.0, 2.0, 4.0, 6.0, 8.0, 10.0]
        assert sum(seen_batches) == 6
    finally:
        batcher.close()


def test_backends_and_parity_check_1000_crops() -> None:
    class _EmbedModel:
        def load(self) -> None:
            pass

        def embed(self, batch: np.ndarray) -> np.ndarray:
            flat = batch.reshape(len(batch), -1).astype(np.float32)
            norms = np.linalg.norm(flat, axis=1, keepdims=True)
            return flat / np.maximum(norms, 1e-12)

    ref = create_inference_backend("torch", model=_EmbedModel(), device="cpu", fp16=False)
    cand = TorchBackend(model=_EmbedModel(), device="cpu", fp16=True)

    rng = np.random.default_rng(42)
    crops = rng.uniform(0.1, 1.0, size=(1000, 16)).astype(np.float32)
    parity = check_embedding_parity(ref, cand, crops, batch_size=64, threshold=0.999)
    assert parity.num_samples == 1000
    assert parity.mean_cosine >= 0.999
    assert parity.passed is True


def test_memory_limits_and_leak_checker(tmp_path) -> None:
    store = TrackStateStore(max_unseen_ms=120_000, max_tracks=3)
    crop = np.zeros((32, 32, 3), dtype=np.uint8)
    for i in range(5):
        st = store.get_or_create("cam-1", f"t-{i}", ts_ms=1000 + i)
        for j in range(5):
            st.add_face_crop(CropRecord(crop=crop, quality=0.5 + j * 0.1, ts_ms=1000 + i))
    assert len(store) == 3
    assert store.total_crops() <= 9

    assert isinstance(configure_gpu_memory_fraction(0.5), bool)
    checker = MemoryLeakChecker()
    checker.sample(0)
    checker.sample(1)
    assert checker.is_flat(max_rss_growth_mb=50.0, max_cuda_growth_mb=50.0)


def test_stream_load_tester_and_csv(tmp_path) -> None:
    def process_frame(ctx: PipelineContext) -> PipelineContext:
        ctx.timings_ms["frame_load"] = 1.0
        ctx.timings_ms["person_detect"] = 2.0
        return ctx

    tester = StreamLoadTester(process_frame, fps_per_camera=2.0, gpu_name="cpu-test")
    results = tester.run_sweep([1, 2, 4, 8], frames_per_camera=3)
    assert [r.cameras for r in results] == [1, 2, 4, 8]
    assert all(r.p95_capture_to_candidate_ms < 5000.0 for r in results)

    csv_path = write_benchmark_csv(results, tmp_path / "bench.csv")
    assert csv_path.exists()
    lines = csv_path.read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 5
