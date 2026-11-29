"""Unit tests for FrameLoadStage and PersonDetectStage."""

from __future__ import annotations

import cv2
import numpy as np

from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stages.frame_load import FrameLoadStage
from src.inference.pipeline.stages.person_detect import PersonDetectStage
from src.models.contracts import Box, FaceDet


class FakeRedisBytes:
    def __init__(self, items: dict[str, bytes]) -> None:
        self.items = items

    def get(self, key: str) -> bytes | None:
        return self.items.get(key)


class FakePersonDetector:
    def detect(self, image: np.ndarray) -> list[Box]:
        del image
        return [Box(x1=10, y1=20, x2=110, y2=240, score=0.92)]


class FakeFaceDetector:
    def detect(self, image: np.ndarray) -> list[FaceDet]:
        del image
        return [
            FaceDet(
                x1=35,
                y1=25,
                x2=85,
                y2=80,
                score=0.88,
                landmarks=[(45, 45), (70, 45), (58, 60), (48, 70), (68, 70)],
                yaw=5.0,
                pitch=1.0,
                roll=0.0,
            )
        ]


def test_frame_load_skips_expired_frame_and_loads_valid_jpeg() -> None:
    img = np.full((120, 160, 3), 80, dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok
    redis_fake = FakeRedisBytes({"frame:cam-1:100": buf.tobytes()})
    stage = FrameLoadStage(redis_fake)

    expired_ctx = PipelineContext("e1", "cam-1", 50, data={"redis_key": "frame:cam-1:50"})
    stage.process(expired_ctx)
    assert expired_ctx.data["skip"] is True
    assert expired_ctx.frame is None

    valid_ctx = PipelineContext("e2", "cam-1", 100, data={"redis_key": "frame:cam-1:100"})
    stage.process(valid_ctx)
    assert valid_ctx.data["skip"] is False
    assert valid_ctx.frame is not None and valid_ctx.frame.shape == (120, 160, 3)


def test_person_detect_runs_detectors_and_skips_when_flagged() -> None:
    stage = PersonDetectStage(FakePersonDetector(), FakeFaceDetector())

    skipped = PipelineContext("e1", "cam-1", 50, data={"skip": True})
    stage.process(skipped)
    assert skipped.data["person_boxes"] == []

    ctx = PipelineContext(
        "e2",
        "cam-1",
        100,
        frame=np.zeros((256, 256, 3), dtype=np.uint8),
        data={"skip": False},
    )
    stage.process(ctx)
    assert len(ctx.data["person_boxes"]) == 1
    assert len(ctx.data["face_boxes"]) == 1
