"""PersonDetectStage: detects person (and optional face) boxes on ctx.frame."""

from __future__ import annotations

from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage
from src.models.contracts import IFaceDetector, IPersonDetector


class PersonDetectStage(Stage):
    """Runs IPersonDetector (and optional IFaceDetector) on the loaded frame."""

    name = "person_detect"

    def __init__(
        self,
        person_detector: IPersonDetector,
        face_detector: IFaceDetector | None = None,
    ) -> None:
        self._person_detector = person_detector
        self._face_detector = face_detector

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip") or ctx.frame is None:
            ctx.data["person_boxes"] = []
            ctx.data["face_boxes"] = []
            return ctx

        persons = self._person_detector.detect(ctx.frame)
        faces = self._face_detector.detect(ctx.frame) if self._face_detector is not None else []
        ctx.data["person_boxes"] = persons
        ctx.data["face_boxes"] = faces
        return ctx
