"""Tests for VerifiedArtifactLoader tamper detection, MlflowModelRegistry, and vector swap."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
import pytest

from scripts.rebuild_vectors import (
    ReferenceRecord,
    ResumableVectorRebuilder,
    VectorIndexSwapManager,
)
from src.models.registry.loader import (
    ArtifactIntegrityError,
    ArtifactManifest,
    VerifiedArtifactLoader,
    compute_sha256,
)
from src.models.registry.mlflow_registry import MlflowModelRegistry
from src.models.registry.startup import load_and_verify_active_artifacts


def _create_artifact(
    registry_root: Path,
    name: str,
    version: str,
    *,
    embedding_dim: int = 512,
    content: bytes = b"weights-v1",
) -> ArtifactManifest:
    art_dir = registry_root / name / version
    art_dir.mkdir(parents=True, exist_ok=True)
    w_path = art_dir / "weights.bin"
    w_path.write_bytes(content)
    manifest = ArtifactManifest(
        name=name,
        version=version,
        files={"weights.bin": compute_sha256(w_path)},
        input_shape=[1, 3, 256, 128],
        embedding_dim=embedding_dim,
        preprocessing={"resize": [256, 128]},
        metrics={"mAP": 0.72},
        dataset_sha256="deadbeef",
    )
    (art_dir / "manifest.json").write_text(manifest.model_dump_json(indent=2), encoding="utf-8")
    return manifest


def test_tampered_artifact_blocks_loading_and_startup(tmp_path: Path) -> None:
    model_dir = tmp_path / "models"
    reg_root = model_dir / "registry"
    m1 = _create_artifact(reg_root, "reid", "1.0.0")
    loader = VerifiedArtifactLoader(reg_root, expected_embedding_dim=512)
    reg = MlflowModelRegistry(reg_root, loader)
    reg.register(m1)
    reg.promote("reid", "1.0.0", "admin-1")

    # Tamper weights file after activation.
    (reg_root / "reid" / "1.0.0" / "weights.bin").write_bytes(b"TAMPERED")
    with pytest.raises(ArtifactIntegrityError, match="SHA-256 mismatch"):
        reg.get_active("reid")

    startup_state = load_and_verify_active_artifacts(model_dir, expected_embedding_dim=512)
    assert "reid" in startup_state.integrity_errors
    assert "reid" not in startup_state.active_versions


def test_dimension_mismatch_blocked_and_promote_rollback_works(tmp_path: Path) -> None:
    reg_root = tmp_path / "registry"
    loader = VerifiedArtifactLoader(reg_root, expected_embedding_dim=512)
    reg = MlflowModelRegistry(reg_root, loader)

    bad_dim = _create_artifact(reg_root, "reid", "bad-dim", embedding_dim=256)
    with pytest.raises(ArtifactIntegrityError, match="embedding_dim"):
        reg.register(bad_dim)

    m1 = _create_artifact(reg_root, "reid", "1.0.0", content=b"v1")
    m2 = _create_artifact(reg_root, "reid", "2.0.0", content=b"v2")
    reg.register(m1)
    reg.register(m2)
    reg.promote("reid", "1.0.0", "admin-1")
    assert reg.get_active("reid").version == "1.0.0"

    reg.promote("reid", "2.0.0", "admin-1")
    assert reg.get_active("reid").version == "2.0.0"

    restored = reg.rollback("reid", "admin-1")
    assert restored == "1.0.0"
    assert reg.get_active("reid").version == "1.0.0"


class _FakeVectorIndexClient:
    def __init__(self) -> None:
        self.indexes: dict[str, dict[str, list[float]]] = {"sentinel-face": {}}

    def ensure_index(self, index_name: str, dimension: int) -> None:
        del dimension
        self.indexes.setdefault(index_name, {})

    def upsert_vector(
        self,
        index_name: str,
        vector_id: str,
        values: list[float],
        metadata: dict[str, Any],
        namespace: str = "active",
    ) -> None:
        del metadata, namespace
        self.indexes.setdefault(index_name, {})[vector_id] = values

    def query_top_k(
        self,
        index_name: str,
        values: list[float],
        top_k: int = 5,
        namespace: str = "active",
    ) -> list[str]:
        del namespace
        q = np.asarray(values, dtype=np.float32)
        scored = []
        for vid, vec in self.indexes.get(index_name, {}).items():
            v = np.asarray(vec, dtype=np.float32)
            scored.append((float(np.dot(q, v)), vid))
        scored.sort(reverse=True)
        return [vid for _, vid in scored[:top_k]]


def test_resumable_vector_rebuild_and_blue_green_swap(tmp_path: Path) -> None:
    client = _FakeVectorIndexClient()
    vecs = {
        "r1": [1.0, 0.0, 0.0],
        "r2": [0.0, 1.0, 0.0],
        "r3": [0.0, 0.0, 1.0],
    }
    for rid, v in vecs.items():
        client.upsert_vector("sentinel-face", f"{rid}:face", v, {})

    refs = [ReferenceRecord(rid, "c1", "face", rid) for rid in vecs]
    rebuilder = ResumableVectorRebuilder(
        client,
        embed_fn=lambda rid: vecs[rid],
        checkpoint_path=tmp_path / "rebuild_ckpt.json",
    )

    # Resumable 2-step rebuild.
    assert (
        rebuilder.rebuild(
            target_index="sentinel-face-v2",
            dimension=3,
            embedding_version="arcface@2",
            references=refs,
            max_items=2,
        )
        == 2
    )
    assert (
        rebuilder.rebuild(
            target_index="sentinel-face-v2",
            dimension=3,
            embedding_version="arcface@2",
            references=refs,
        )
        == 1
    )

    overlap = rebuilder.compare_top_matches(
        old_index="sentinel-face",
        new_index="sentinel-face-v2",
        probes=[[1.0, 0.0, 0.0], [0.0, 1.0, 0.0]],
        top_k=2,
    )
    assert overlap == 1.0

    swap = VectorIndexSwapManager(tmp_path / "active_index.json", "sentinel-face")
    assert swap.swap("sentinel-face-v2") == "sentinel-face-v2"
    assert swap.active_index == "sentinel-face-v2"
    assert swap.rollback() == "sentinel-face"
