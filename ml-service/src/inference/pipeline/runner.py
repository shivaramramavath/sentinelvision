"""PipelineRunner executing Stage instances in order with per-stage timing."""

import time

from src.core.exceptions.errors import MLServiceError
from src.core.metrics import PIPELINE_STAGE_DURATION
from src.inference.pipeline.base_pipeline import BasePipeline
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage


class PipelineRunner(BasePipeline):
    """Runs a sequence of Stage instances and records timings_ms per stage."""

    def __init__(self, stages: list[Stage]) -> None:
        self._stages = list(stages)

    def run(self, ctx: PipelineContext) -> PipelineContext:
        current = ctx
        for stage in self._stages:
            start = time.perf_counter()
            try:
                current = stage.process(current)
            except MLServiceError:
                raise
            except Exception as exc:
                raise MLServiceError(
                    "PIPELINE_STAGE_FAILED",
                    f"Stage '{stage.name}' failed: {exc}",
                    status_code=500,
                    details={"stage": stage.name},
                ) from exc
            finally:
                elapsed_s = time.perf_counter() - start
                current.timings_ms[stage.name] = round(elapsed_s * 1000, 3)
                PIPELINE_STAGE_DURATION.labels(stage=stage.name).observe(elapsed_s)
        return current
