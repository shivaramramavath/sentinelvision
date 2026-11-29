"""Vector store protocol and Pinecone adapter for face & ReID indexes."""

from __future__ import annotations

from typing import Any, Literal, Protocol

from pinecone import Pinecone

Modality = Literal["face", "reid"]


class IVectorStore(Protocol):
    def upsert(
        self,
        modality: Modality,
        reference_id: str,
        vector: list[float],
        metadata: dict[str, Any],
        namespace: str = "active",
    ) -> str: ...

    def query(
        self,
        modality: Modality,
        vector: list[float],
        top_k: int = 5,
        filter_dict: dict[str, Any] | None = None,
        namespace: str = "active",
    ) -> list[dict[str, Any]]: ...

    def delete_by_case(self, case_id: str, namespace: str = "active") -> None: ...

    def delete_by_reference(self, reference_id: str, namespace: str = "active") -> None: ...


class PineconeStore:
    """Manages face and ReID Pinecone indexes with {referenceId}:{modality} IDs."""

    def __init__(
        self,
        client: Pinecone,
        face_index_name: str,
        reid_index_name: str,
    ) -> None:
        self._client = client
        self._face_index_name = face_index_name
        self._reid_index_name = reid_index_name

    def _index(self, modality: Modality) -> Any:
        name = self._face_index_name if modality == "face" else self._reid_index_name
        return self._client.Index(name)

    def assert_dimensions(self, expected_dim: int) -> None:
        for name in (self._face_index_name, self._reid_index_name):
            desc = self._client.describe_index(name)
            dim = getattr(desc, "dimension", None)
            if dim is not None and int(dim) != expected_dim:
                raise RuntimeError(
                    f"Pinecone index '{name}' dimension {dim} != EMBEDDING_DIM {expected_dim}"
                )

    @staticmethod
    def vector_id(reference_id: str, modality: Modality) -> str:
        return f"{reference_id}:{modality}"

    def upsert(
        self,
        modality: Modality,
        reference_id: str,
        vector: list[float],
        metadata: dict[str, Any],
        namespace: str = "active",
    ) -> str:
        vid = self.vector_id(reference_id, modality)
        self._index(modality).upsert(
            vectors=[{"id": vid, "values": vector, "metadata": metadata}],
            namespace=namespace,
        )
        return vid

    def query(
        self,
        modality: Modality,
        vector: list[float],
        top_k: int = 5,
        filter_dict: dict[str, Any] | None = None,
        namespace: str = "active",
    ) -> list[dict[str, Any]]:
        res = self._index(modality).query(
            vector=vector,
            top_k=top_k,
            filter=filter_dict,
            include_metadata=True,
            namespace=namespace,
        )
        matches = getattr(res, "matches", None) or []
        return [
            {
                "id": getattr(m, "id", ""),
                "score": float(getattr(m, "score", 0.0)),
                "metadata": dict(getattr(m, "metadata", {}) or {}),
            }
            for m in matches
        ]

    def delete_by_case(self, case_id: str, namespace: str = "active") -> None:
        for modality in ("face", "reid"):
            self._index(modality).delete(  # type: ignore[arg-type]
                filter={"caseId": {"$eq": case_id}},
                namespace=namespace,
            )

    def delete_by_reference(self, reference_id: str, namespace: str = "active") -> None:
        for modality in ("face", "reid"):
            self._index(modality).delete(  # type: ignore[arg-type]
                ids=[self.vector_id(reference_id, modality)],
                namespace=namespace,
            )
