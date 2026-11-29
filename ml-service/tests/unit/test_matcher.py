"""Unit tests for PineconeMatcher and top-2 per-case grouping."""

from __future__ import annotations

from typing import Any

import numpy as np

from src.inference.matching.matcher import PineconeMatcher, group_top_two_by_case


class FakeVectorStore:
    def __init__(self, rows: list[dict[str, Any]]) -> None:
        self.rows = rows
        self.calls: list[dict[str, Any]] = []

    def upsert(self, *args: Any, **kwargs: Any) -> str:
        del args, kwargs
        return ""

    def query(
        self,
        modality: str,
        vector: list[float],
        top_k: int = 5,
        filter_dict: dict[str, Any] | None = None,
        namespace: str = "active",
    ) -> list[dict[str, Any]]:
        self.calls.append(
            {
                "modality": modality,
                "dim": len(vector),
                "top_k": top_k,
                "filter_dict": filter_dict,
                "namespace": namespace,
            }
        )
        return self.rows

    def delete_by_case(self, case_id: str, namespace: str = "active") -> None:
        del case_id, namespace

    def delete_by_reference(self, reference_id: str, namespace: str = "active") -> None:
        del reference_id, namespace


def test_pinecone_matcher_queries_active_namespace_and_groups_top_two() -> None:
    store = FakeVectorStore(
        [
            {
                "id": "r1:face",
                "score": 0.72,
                "metadata": {"caseId": "c1", "imageId": "r1", "poseBin": "frontal"},
            },
            {
                "id": "r2:face",
                "score": 0.88,
                "metadata": {"caseId": "c1", "imageId": "r2", "poseBin": "left"},
            },
            {
                "id": "r3:face",
                "score": 0.65,
                "metadata": {"caseId": "c1", "imageId": "r3", "poseBin": "frontal"},
            },
            {
                "id": "r4:face",
                "score": 0.81,
                "metadata": {"caseId": "c2", "imageId": "r4", "poseBin": "right"},
            },
        ]
    )
    matcher = PineconeMatcher(store)
    matches = matcher.match("face", np.ones(512, dtype=np.float32), top_k=10)

    assert store.calls[0]["namespace"] == "active"
    assert store.calls[0]["top_k"] == 10
    grouped = group_top_two_by_case(matches)
    assert [m.reference_id for m in grouped["c1"]] == ["r2", "r1"]
    assert [m.reference_id for m in grouped["c2"]] == ["r4"]
