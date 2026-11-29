"""Per-case Re-ID hard negative filter with Pinecone hardneg cache & pub/sub invalidation."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol, runtime_checkable

import numpy as np

from src.infrastructure.pinecone_store import IVectorStore


@dataclass(frozen=True)
class HardNegativeResult:
    suppressed: bool
    adjusted_reid: float
    max_neg_sim: float
    reason: str


@runtime_checkable
class IHardNegativeStore(Protocol):
    def get_case_vectors(self, case_id: str) -> list[np.ndarray]: ...
    def invalidate(self, case_id: str | None = None) -> None: ...


class PineconeHardNegativeStore:
    """Loads per-case Re-ID hard negatives from Pinecone `hardneg` namespace."""

    def __init__(self, vector_store: IVectorStore) -> None:
        self._store = vector_store
        self._cache: dict[str, list[np.ndarray]] = {}

    def get_case_vectors(self, case_id: str) -> list[np.ndarray]:
        if case_id in self._cache:
            return self._cache[case_id]
        rows = self._store.query(
            modality="reid",
            vector=[0.0] * 512,
            top_k=50,
            filter_dict={"caseId": {"$eq": case_id}},
            namespace="hardneg",
        )
        vecs = [
            np.asarray(r["values"], dtype=np.float32)
            for r in rows
            if isinstance(r, dict) and r.get("values") is not None
        ]
        self._cache[case_id] = vecs
        return vecs

    def invalidate(self, case_id: str | None = None) -> None:
        if case_id is None:
            self._cache.clear()
        else:
            self._cache.pop(case_id, None)


class HardNegativeFilter:
    """Suppresses >= 0.88 and penalises [0.65, 0.88) by 0.75 * (s_neg - 0.60)."""

    def __init__(
        self,
        store: IHardNegativeStore,
        *,
        suppress_threshold: float = 0.88,
        penalise_floor: float = 0.65,
        penalty_weight: float = 0.75,
        penalty_offset: float = 0.60,
    ) -> None:
        self._store = store
        self._suppress = suppress_threshold
        self._floor = penalise_floor
        self._weight = penalty_weight
        self._offset = penalty_offset

    @staticmethod
    def _max_cosine(emb: np.ndarray, negs: list[np.ndarray]) -> float:
        if not negs:
            return 0.0
        q = np.asarray(emb, dtype=np.float32).reshape(-1)
        q_norm = q / max(1e-12, float(np.linalg.norm(q)))
        best = 0.0
        for neg in negs:
            v = np.asarray(neg, dtype=np.float32).reshape(-1)
            v_norm = v / max(1e-12, float(np.linalg.norm(v)))
            best = max(best, float(np.dot(q_norm, v_norm)))
        return best

    def evaluate(
        self,
        case_id: str,
        reid_embedding: np.ndarray | None,
        reid_score: float,
    ) -> HardNegativeResult:
        if reid_embedding is None:
            return HardNegativeResult(False, reid_score, 0.0, "no_reid_embedding")
        negs = self._store.get_case_vectors(case_id)
        max_sim = self._max_cosine(reid_embedding, negs)
        if max_sim >= self._suppress:
            return HardNegativeResult(True, 0.0, max_sim, "hard_negative_suppressed")
        if max_sim >= self._floor:
            penalty = self._weight * (max_sim - self._offset)
            return HardNegativeResult(
                False,
                max(0.0, reid_score - penalty),
                max_sim,
                "hard_negative_penalised",
            )
        return HardNegativeResult(False, reid_score, max_sim, "clear")

    def on_invalidate(self, case_id: str | None = None) -> None:
        self._store.invalidate(case_id)
