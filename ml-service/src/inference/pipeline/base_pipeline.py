"""Abstract pipeline runner contract. Pattern: Pipeline."""

from abc import ABC, abstractmethod

from src.inference.pipeline.context import PipelineContext


class BasePipeline(ABC):
    """Base contract for inference pipelines."""

    @abstractmethod
    def run(self, ctx: PipelineContext) -> PipelineContext:
        """Execute pipeline stages over ctx."""
