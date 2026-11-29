"""Unit tests for HardNegativeFilter suppression, penalty, and invalidation."""

from __future__ import annotations

import numpy as np
import pytest

from src.inference.matching.hard_negatives import HardNegativeFilter


class _FakeHardNegStore:
    def __init__(self, vectors: dict[str, list[np.ndarray]]) -> None:
        self.vectors = vectors
        self.invalidated: list[str | None] = []

    def get_case_vectors(self, case_id: str) -> list[np.ndarray]:
        return self.vectors.get(case_id, [])

    def invalidate(self, case_id: str | None = None) -> None:
        self.invalidated.append(case_id)
        if case_id is None:
            self.vectors.clear()
        else:
            self.vectors.pop(case_id, None)


def test_hard_negative_suppresses_and_penalises_and_invalidates() -> None:
    emb = np.array([1.0, 0.0], dtype=np.float32)
    # 0.90 cosine -> suppressed; 0.76 cosine -> penalty = 0.75*(0.76-0.60)=0.12
    neg_high = np.array([0.90, np.sqrt(1.0 - 0.90**2)], dtype=np.float32)
    neg_mid = np.array([0.76, np.sqrt(1.0 - 0.76**2)], dtype=np.float32)

    store = _FakeHardNegStore({"c-high": [neg_high], "c-mid": [neg_mid]})
    flt = HardNegativeFilter(store)

    res_sup = flt.evaluate("c-high", emb, reid_score=0.85)
    assert res_sup.suppressed is True and res_sup.adjusted_reid == 0.0

    res_pen = flt.evaluate("c-mid", emb, reid_score=0.80)
    assert res_pen.suppressed is False
    assert res_pen.adjusted_reid == pytest.approx(0.68, abs=1e-4)

    flt.on_invalidate("c-high")
    assert store.invalidated == ["c-high"]
    assert flt.evaluate("c-high", emb, reid_score=0.85).suppressed is False
