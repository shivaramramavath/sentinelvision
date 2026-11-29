"""64x64 grayscale mean-absolute-difference motion gate with periodic keepalive."""

from __future__ import annotations

import time
from collections.abc import Callable
from dataclasses import dataclass

import cv2
import numpy as np


@dataclass(frozen=True)
class MotionDecision:
    keep: bool
    motion: float
    reason: str


class MotionGate:
    """Filters static frames using 64x64 grayscale MAD >= threshold plus keepalive."""

    def __init__(
        self,
        *,
        threshold: float = 12.0,
        keepalive_seconds: float = 5.0,
        clock: Callable[[], float] | None = None,
    ) -> None:
        self._threshold = threshold
        self._keepalive_seconds = keepalive_seconds
        self._clock = clock or time.monotonic
        self._prev_thumb: np.ndarray | None = None
        self._last_kept_at: float | None = None

    @staticmethod
    def _to_thumb(frame: np.ndarray) -> np.ndarray:
        if frame.ndim == 3:
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        else:
            gray = frame
        resized = cv2.resize(gray, (64, 64), interpolation=cv2.INTER_AREA)
        return resized.astype(np.float32)

    def evaluate(self, frame: np.ndarray) -> MotionDecision:
        now = self._clock()
        thumb = self._to_thumb(frame)

        if self._prev_thumb is None or self._last_kept_at is None:
            self._prev_thumb = thumb
            self._last_kept_at = now
            return MotionDecision(keep=True, motion=self._threshold, reason="initial")

        mad = float(np.mean(np.abs(thumb - self._prev_thumb)))
        if mad >= self._threshold:
            self._prev_thumb = thumb
            self._last_kept_at = now
            return MotionDecision(keep=True, motion=mad, reason="motion")

        if now - self._last_kept_at >= self._keepalive_seconds:
            self._prev_thumb = thumb
            self._last_kept_at = now
            return MotionDecision(keep=True, motion=mad, reason="keepalive")

        self._prev_thumb = thumb
        return MotionDecision(keep=False, motion=mad, reason="static")
