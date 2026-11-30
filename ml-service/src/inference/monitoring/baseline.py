"""Per-camera and per-modality baseline score distribution & rolling window store."""

from __future__ import annotations

import json
from collections import deque
from typing import Any

import numpy as np


class BaselineStore:
    """Stores calibration score baselines and rolling score windows per camera/modality."""

    def __init__(self, redis_client: Any = None, *, window_maxlen: int = 2000) -> None:
        self._redis = redis_client
        self._window_maxlen = window_maxlen
        self._baselines: dict[tuple[str, str], np.ndarray] = {}
        self._windows: dict[tuple[str, str], deque[float]] = {}

    def set_baseline(self, camera_id: str, modality: str, scores: np.ndarray) -> None:
        arr = np.asarray(scores, dtype=np.float64)
        self._baselines[(camera_id, modality)] = arr
        if self._redis is not None:
            key = f"ml:baseline:{camera_id}:{modality}"
            self._redis.set(key, json.dumps(arr.tolist()))

    def get_baseline(self, camera_id: str, modality: str) -> np.ndarray | None:
        key_tuple = (camera_id, modality)
        if key_tuple in self._baselines:
            return self._baselines[key_tuple]
        if self._redis is not None:
            raw = self._redis.get(f"ml:baseline:{camera_id}:{modality}")
            if raw:
                arr = np.asarray(json.loads(raw), dtype=np.float64)
                self._baselines[key_tuple] = arr
                return arr
        return None

    def push_window_score(self, camera_id: str, modality: str, score: float) -> None:
        key_tuple = (camera_id, modality)
        buf = self._windows.setdefault(
            key_tuple, deque(maxlen=self._window_maxlen)
        )
        buf.append(float(score))
        if self._redis is not None:
            rkey = f"ml:window:{camera_id}:{modality}"
            self._redis.lpush(rkey, str(float(score)))
            self._redis.ltrim(rkey, 0, self._window_maxlen - 1)

    def get_window(self, camera_id: str, modality: str) -> np.ndarray:
        buf = self._windows.get((camera_id, modality))
        if buf:
            return np.asarray(list(buf), dtype=np.float64)
        if self._redis is not None:
            raw = self._redis.lrange(
                f"ml:window:{camera_id}:{modality}", 0, self._window_maxlen - 1
            )
            if raw:
                return np.asarray([float(x) for x in raw], dtype=np.float64)
        return np.asarray([], dtype=np.float64)
