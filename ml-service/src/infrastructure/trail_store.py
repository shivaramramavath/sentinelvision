"""TrailStore managing per-case sighting vectors in Pinecone namespace `trail`."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol, runtime_checkable

import numpy as np

from src.infrastructure.pinecone_store import IVectorStore, Modality


@dataclass(frozen=True)
class TrailVectorRecord:
    sighting_id: str
    case_id: str
    camera_id: str
    ts_ms: int
    modality: Modality
    vector: np.ndarray
    embedding_version: str


@runtime_checkable
class ITrailStore(Protocol):
    def upsert(
        self,
        *,
        sighting_id: str,
        case_id: str,
        camera_id: str,
        ts_ms: int,
        modality: Modality,
        vector: list[float],
        embedding_version: str,
    ) -> str: ...

    def list_case_vectors(
        self,
        case_id: str,
        modality: Modality,
    ) -> list[TrailVectorRecord]: ...

    def delete_by_sighting(self, sighting_id: str) -> None: ...

    def delete_by_case(self, case_id: str) -> None: ...


class TrailStore:
    """Pinecone `trail` namespace store using {sightingId}:{modality} IDs."""

    NAMESPACE = "trail"

    def __init__(self, vector_store: IVectorStore, *, embedding_dim: int = 512) -> None:
        self._store = vector_store
        self._embedding_dim = embedding_dim

    @staticmethod
    def vector_id(sighting_id: str, modality: Modality) -> str:
        return f"{sighting_id}:{modality}"

    def upsert(
        self,
        *,
        sighting_id: str,
        case_id: str,
        camera_id: str,
        ts_ms: int,
        modality: Modality,
        vector: list[float],
        embedding_version: str,
    ) -> str:
        vid = self._store.upsert(
            modality=modality,
            reference_id=sighting_id,
            vector=vector,
            metadata={
                "caseId": case_id,
                "sightingId": sighting_id,
                "cameraId": camera_id,
                "ts": ts_ms,
                "embeddingVersion": embedding_version,
            },
            namespace=self.NAMESPACE,
        )
        return vid

    def list_case_vectors(
        self,
        case_id: str,
        modality: Modality,
    ) -> list[TrailVectorRecord]:
        rows = self._store.query(
            modality=modality,
            vector=[0.0] * self._embedding_dim,
            top_k=50,
            filter_dict={"caseId": {"$eq": case_id}},
            namespace=self.NAMESPACE,
        )
        records: list[TrailVectorRecord] = []
        for row in rows:
            meta: dict[str, Any] = row.get("metadata") or {}
            vals = row.get("values")
            if vals is None:
                continue
            records.append(
                TrailVectorRecord(
                    sighting_id=str(meta.get("sightingId") or row.get("id", "").split(":")[0]),
                    case_id=str(meta.get("caseId") or case_id),
                    camera_id=str(meta.get("cameraId") or ""),
                    ts_ms=int(meta.get("ts") or 0),
                    modality=modality,
                    vector=np.asarray(vals, dtype=np.float32),
                    embedding_version=str(meta.get("embeddingVersion") or ""),
                )
            )
        records.sort(key=lambda r: r.ts_ms, reverse=True)
        return records

    def delete_by_sighting(self, sighting_id: str) -> None:
        self._store.delete_by_reference(sighting_id, namespace=self.NAMESPACE)

    def delete_by_case(self, case_id: str) -> None:
        self._store.delete_by_case(case_id, namespace=self.NAMESPACE)
