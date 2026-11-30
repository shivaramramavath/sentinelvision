"""Redis GPU lease (`lock:gpu:training`) with live-inference latency guard."""

from __future__ import annotations

from typing import Any


class GpuLease:
    """Acquires exclusive training GPU lease and pauses if live latency breaches budget."""

    LOCK_KEY = "lock:gpu:training"

    def __init__(self, redis_client: Any = None, *, ttl_sec: int = 300) -> None:
        self._redis = redis_client
        self._ttl_sec = ttl_sec
        self._local_held = False

    def acquire(self, owner_id: str) -> bool:
        if self._redis is not None:
            ok = self._redis.set(self.LOCK_KEY, owner_id, nx=True, ex=self._ttl_sec)
            self._local_held = bool(ok)
            return self._local_held
        if self._local_held:
            return False
        self._local_held = True
        return True

    def heartbeat(self, owner_id: str) -> bool:
        if self._redis is not None:
            current = self._redis.get(self.LOCK_KEY)
            if current and str(current) == owner_id:
                self._redis.expire(self.LOCK_KEY, self._ttl_sec)
                return True
            return False
        return self._local_held

    def release(self) -> None:
        self._local_held = False
        if self._redis is not None:
            self._redis.delete(self.LOCK_KEY)

    @staticmethod
    def should_pause(*, live_p95_ms: float, budget_ms: float = 300.0) -> bool:
        return live_p95_ms > budget_ms
