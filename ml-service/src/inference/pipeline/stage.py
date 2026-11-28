"""Abstract pipeline stage contract. Pattern: Pipeline / Chain."""

from abc import ABC, abstractmethod

from src.inference.pipeline.context import PipelineContext


class Stage(ABC):
    """Single stage in an inference pipeline."""

    name: str

    @abstractmethod
    def process(self, ctx: PipelineContext) -> PipelineContext:
        """Process ctx and return updated ctx."""
