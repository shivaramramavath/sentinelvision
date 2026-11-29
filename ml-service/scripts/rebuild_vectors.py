"""Versioned vector index rebuilder and blue/green ACTIVE_VECTOR_INDEX swap."""

from __future__ import annotations

import json
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Protocol


class IVectorIndexClient(Protocol):
    def ensure_index(self, index_name: str, dimension: int) -> None: ...

    def upsert_vector(
        self,
        index_name: str,
        vector_id: str,
        values: list[float],
        metadata: dict[str, Any],
        namespace: str = "active",
    ) -> None: ...

    def query_top_k(
        self,
        index_name: str,
        values: list[float],
        top_k: int = 5,
        namespace: str = "active",
    ) -> list[str]: ...


@dataclass(frozen=True)
class ReferenceRecord:
    reference_id: str
    case_id: str
    modality: str
    payload: Any


class VectorIndexSwapManager:
    """Blue/green ACTIVE_VECTOR_INDEX manager keeping previous index for rollback."""

    def __init__(self, state_path: Path, initial_index: str) -> None:
        self._state_path = state_path
        self._state_path.parent.mkdir(parents=True, exist_ok=True)
        if not self._state_path.exists():
            self._write({"active": initial_index, "previous": None})

    def _read(self) -> dict[str, str | None]:
        return json.loads(self._state_path.read_text(encoding="utf-8"))

    def _write(self, data: dict[str, str | None]) -> None:
        self._state_path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    @property
    def active_index(self) -> str:
        return str(self._read()["active"])

    @property
    def previous_index(self) -> str | None:
        return self._read().get("previous")

    def swap(self, new_index: str) -> str:
        cur = self.active_index
        self._write({"active": new_index, "previous": cur})
        return new_index

    def rollback(self) -> str:
        prev = self.previous_index
        if not prev:
            raise RuntimeError("No previous vector index available for rollback")
        cur = self.active_index
        self._write({"active": prev, "previous": cur})
        return prev


class ResumableVectorRebuilder:
    """Re-embeds references into `sentinel-{modality}-v{n}` with resumable checkpoints."""

    def __init__(
        self,
        client: IVectorIndexClient,
        embed_fn: Callable[[Any], list[float]],
        checkpoint_path: Path,
    ) -> None:
        self._client = client
        self._embed_fn = embed_fn
        self._checkpoint_path = checkpoint_path
        self._checkpoint_path.parent.mkdir(parents=True, exist_ok=True)

    def _load_done(self) -> set[str]:
        if not self._checkpoint_path.exists():
            return set()
        return set(json.loads(self._checkpoint_path.read_text(encoding="utf-8")))

    def _save_done(self, done: set[str]) -> None:
        self._checkpoint_path.write_text(json.dumps(sorted(done)), encoding="utf-8")

    def rebuild(
        self,
        *,
        target_index: str,
        dimension: int,
        embedding_version: str,
        references: list[ReferenceRecord],
        max_items: int | None = None,
    ) -> int:
        self._client.ensure_index(target_index, dimension)
        done = self._load_done()
        processed = 0

        for ref in references:
            vid = f"{ref.reference_id}:{ref.modality}"
            if vid in done:
                continue
            vec = self._embed_fn(ref.payload)
            self._client.upsert_vector(
                target_index,
                vid,
                vec,
                {
                    "caseId": ref.case_id,
                    "imageId": ref.reference_id,
                    "embeddingVersion": embedding_version,
                },
            )
            done.add(vid)
            self._save_done(done)
            processed += 1
            if max_items is not None and processed >= max_items:
                break
        return processed

    def compare_top_matches(
        self,
        *,
        old_index: str,
        new_index: str,
        probes: list[list[float]],
        top_k: int = 5,
    ) -> float:
        if not probes:
            return 1.0
        overlaps: list[float] = []
        for vec in probes:
            old_ids = set(self._client.query_top_k(old_index, vec, top_k=top_k))
            new_ids = set(self._client.query_top_k(new_index, vec, top_k=top_k))
            union = old_ids | new_ids
            overlaps.append(len(old_ids & new_ids) / len(union) if union else 1.0)
        return float(sum(overlaps) / len(overlaps))
