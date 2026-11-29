"""IMatcher protocol, PineconeMatcher adapter, and top-2 per-case grouping."""

from __future__ import annotations

import time
from collections import defaultdict
from typing import Protocol, runtime_checkable

import numpy as np
from pydantic import BaseModel

from src.infrastructure.pinecone_store import IVectorStore, Modality


class RawMatch(BaseModel):
    reference_id: str
    case_id: str
    modality: Modality
    score: float
    pose_bin: str = "frontal"


@runtime_checkable
class IMatcher(Protocol):
    def match(
        self, modality: Modality, embedding: np.ndarray, top_k: int = 10
    ) -> list[RawMatch]: ...


class PineconeMatcher:
    """Queries Pinecone `sentinel-face` and `sentinel-reid` in namespace `active`."""

    def __init__(self, vector_store: IVectorStore, *, namespace: str = "active") -> None:
        self._store = vector_store
        self._namespace = namespace
        self.last_query_ms: float = 0.0

    def match(
        self,
        modality: Modality,
        embedding: np.ndarray,
        top_k: int = 10,
    ) -> list[RawMatch]:
        vec = np.asarray(embedding, dtype=np.float32).reshape(-1).tolist()
        t0 = time.perf_counter()
        rows = self._store.query(
            modality=modality,
            vector=vec,
            top_k=top_k,
            namespace=self._namespace,
        )
        self.last_query_ms = (time.perf_counter() - t0) * 1000.0

        matches: list[RawMatch] = []
        for row in rows:
            meta = row.get("metadata") or {}
            case_id = str(meta.get("caseId") or "")
            if not case_id:
                continue
            ref_id = str(meta.get("imageId") or row.get("id") or "")
            matches.append(
                RawMatch(
                    reference_id=ref_id,
                    case_id=case_id,
                    modality=modality,
                    score=float(row.get("score", 0.0)),
                    pose_bin=str(meta.get("poseBin") or "frontal"),
                )
            )
        return matches


def group_top_two_by_case(matches: list[RawMatch]) -> dict[str, list[RawMatch]]:
    """Group matches by `case_id` and keep the top 2 similarities per case."""
    grouped: dict[str, list[RawMatch]] = defaultdict(list)
    for m in matches:
        grouped[m.case_id].append(m)

    top_two: dict[str, list[RawMatch]] = {}
    for case_id, items in grouped.items():
        items.sort(key=lambda m: m.score, reverse=True)
        top_two[case_id] = items[:2]
    return top_two
