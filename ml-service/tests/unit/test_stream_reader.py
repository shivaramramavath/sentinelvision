"""Unit tests for StreamReader RTSP/TCP reconnect and timestamping."""

from __future__ import annotations

import numpy as np
import pytest

from src.workers.sampler.stream_reader import StreamReader


class FakeCapture:
    def __init__(self, opened: bool, frames: list[tuple[bool, np.ndarray | None]]) -> None:
        self._opened = opened
        self._frames = list(frames)
        self.released = False

    def isOpened(self) -> bool:  # noqa: N802
        return self._opened

    def read(self) -> tuple[bool, np.ndarray | None]:
        if not self._frames:
            return False, None
        return self._frames.pop(0)

    def release(self) -> None:
        self.released = True


@pytest.mark.anyio
async def test_stream_reader_stamps_clock_offset_and_increments_seq() -> None:
    frame = np.zeros((480, 640, 3), dtype=np.uint8)
    cap = FakeCapture(True, [(True, frame), (True, frame)])
    reader = StreamReader(
        "cam-1",
        "rtsp://localhost:8554/cam_cam-1_ai",
        clock_offset_ms=250,
        capture_factory=lambda _url: cap,
        clock_ms=lambda: 1_700_000_000_000,
    )

    f1 = await reader.read_frame()
    f2 = await reader.read_frame()
    assert f1 is not None and f2 is not None
    assert f1.seq == 1
    assert f2.seq == 2
    assert f1.ts_ms == 1_700_000_000_250
    assert f1.width == 640 and f1.height == 480
    await reader.close()
    assert cap.released is True


@pytest.mark.anyio
async def test_stream_reader_reconnects_with_exponential_backoff() -> None:
    frame = np.zeros((240, 320, 3), dtype=np.uint8)
    captures = [
        FakeCapture(False, []),
        FakeCapture(True, [(False, None)]),
        FakeCapture(True, [(True, frame)]),
    ]
    reader = StreamReader(
        "cam-2",
        "rtsp://localhost:8554/cam_cam-2_ai",
        base_backoff_seconds=0.001,
        max_backoff_seconds=0.01,
        capture_factory=lambda _url: captures.pop(0),
        clock_ms=lambda: 1000,
    )

    assert await reader.read_frame() is None  # open failed -> backoff 0.001 -> 0.002
    assert await reader.read_frame() is None  # read failed -> backoff 0.002 -> 0.004
    recovered = await reader.read_frame()
    assert recovered is not None
    assert recovered.seq == 1
    assert reader.reconnect_count == 2
    await reader.close()
