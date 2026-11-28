"""Unit tests for PipelineRunner stage ordering, timings, and error stop."""

import time

import pytest

from src.core.exceptions.errors import MLServiceError
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.runner import PipelineRunner
from src.inference.pipeline.stage import Stage


class AppendStage(Stage):
    def __init__(self, name: str, sleep_s: float = 0.0) -> None:
        self.name = name
        self._sleep_s = sleep_s

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if self._sleep_s > 0:
            time.sleep(self._sleep_s)
        order = ctx.data.setdefault("order", [])
        order.append(self.name)
        return ctx


class FailingStage(Stage):
    name = "fail_stage"

    def process(self, ctx: PipelineContext) -> PipelineContext:
        raise RuntimeError("bad frame")


def test_pipeline_runner_orders_and_times_stages() -> None:
    runner = PipelineRunner([AppendStage("decode", 0.005), AppendStage("gate")])
    ctx = PipelineContext(event_id="e1", camera_id="c1", ts_ms=1000)

    out = runner.run(ctx)
    assert out.data["order"] == ["decode", "gate"]
    assert "decode" in out.timings_ms and out.timings_ms["decode"] >= 0
    assert "gate" in out.timings_ms and out.timings_ms["gate"] >= 0


def test_pipeline_runner_stops_on_exception() -> None:
    runner = PipelineRunner([AppendStage("first"), FailingStage(), AppendStage("never")])
    ctx = PipelineContext(event_id="e2", camera_id="c1", ts_ms=1000)

    with pytest.raises(MLServiceError) as exc_info:
        runner.run(ctx)

    assert exc_info.value.code == "PIPELINE_STAGE_FAILED"
    assert ctx.data["order"] == ["first"]
