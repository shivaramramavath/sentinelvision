"""Per-camera RTSP stream reader over TCP with exponential-backoff reconnect."""

from __future__ import annotations

import asyncio
import logging
import os
import time
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any, Protocol, runtime_checkable

import cv2
import numpy as np

logger = logging.getLogger(__name__)


@dataclass
class CapturedFrame:
    image: np.ndarray
    ts_ms: int
    width: int
    height: int
    seq: int


@runtime_checkable
class IStreamReader(Protocol):
    async def read_frame(self) -> CapturedFrame | None: ...
    async def close(self) -> None: ...


def _default_capture_factory(rtsp_url: str) -> Any:
    os.environ.setdefault("OPENCV_FFMPEG_CAPTURE_OPTIONS", "rtsp_transport;tcp")
    cap = cv2.VideoCapture(rtsp_url, cv2.CAP_FFMPEG)
    if hasattr(cv2, "CAP_PROP_BUFFERSIZE"):
        cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
    return cap


class StreamReader:
    """Reads frames from a camera's AI RTSP path over TCP using a worker thread."""

    def __init__(
        self,
        camera_id: str,
        rtsp_url: str,
        *,
        clock_offset_ms: int = 0,
        base_backoff_seconds: float = 1.0,
        max_backoff_seconds: float = 30.0,
        capture_factory: Callable[[str], Any] | None = None,
        clock_ms: Callable[[], int] | None = None,
    ) -> None:
        self.camera_id = camera_id
        self.rtsp_url = rtsp_url
        self._clock_offset_ms = clock_offset_ms
        self._base_backoff = base_backoff_seconds
        self._max_backoff = max_backoff_seconds
        self._backoff = base_backoff_seconds
        self._capture_factory = capture_factory or _default_capture_factory
        self._clock_ms = clock_ms or (lambda: int(time.time() * 1000))
        self._cap: Any = None
        self._seq = 0
        self.reconnect_count = 0

    def _open_sync(self) -> bool:
        if self._cap is not None:
            try:
                self._cap.release()
            except Exception:
                pass
            self._cap = None

        cap = self._capture_factory(self.rtsp_url)
        if cap is None or not cap.isOpened():
            if cap is not None:
                try:
                    cap.release()
                except Exception:
                    pass
            return False
        self._cap = cap
        return True

    def _read_sync(self) -> tuple[bool, np.ndarray | None]:
        if self._cap is None:
            return False, None
        ok, frame = self._cap.read()
        if not ok or frame is None:
            return False, None
        return True, frame

    def _close_sync(self) -> None:
        if self._cap is not None:
            try:
                self._cap.release()
            finally:
                self._cap = None

    async def read_frame(self) -> CapturedFrame | None:
        if self._cap is None:
            opened = await asyncio.to_thread(self._open_sync)
            if not opened:
                self.reconnect_count += 1
                delay = self._backoff
                self._backoff = min(self._max_backoff, self._backoff * 2.0)
                logger.warning(
                    "RTSP open failed for camera %s (%s); retrying in %.2fs",
                    self.camera_id,
                    self.rtsp_url,
                    delay,
                )
                await asyncio.sleep(delay)
                return None

        ok, frame = await asyncio.to_thread(self._read_sync)
        if not ok or frame is None:
            await asyncio.to_thread(self._close_sync)
            self.reconnect_count += 1
            delay = self._backoff
            self._backoff = min(self._max_backoff, self._backoff * 2.0)
            logger.warning(
                "RTSP read failed for camera %s; reconnecting in %.2fs",
                self.camera_id,
                delay,
            )
            await asyncio.sleep(delay)
            return None

        self._backoff = self._base_backoff
        self._seq += 1
        height, width = frame.shape[:2]
        ts_ms = self._clock_ms() + self._clock_offset_ms
        return CapturedFrame(
            image=frame,
            ts_ms=ts_ms,
            width=int(width),
            height=int(height),
            seq=self._seq,
        )

    async def close(self) -> None:
        await asyncio.to_thread(self._close_sync)
