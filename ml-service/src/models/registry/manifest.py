"""ArtifactManifest and VerifiedArtifactLoader verifying SHA-256 hashes & dimensions."""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import Any, Protocol, runtime_checkable

from pydantic import BaseModel, Field

from src.core.exceptions.errors import MLServiceError


class ArtifactIntegrityError(MLServiceError):
    """Raised when an artifact file hash, dimension, or preprocessing config fails checks."""

    def __init__(self, message: str, details: dict[str, Any] | None = None) -> None:
        super().__init__(
            "ARTIFACT_INTEGRITY_FAILED",
            message,
            status_code=500,
            details=details,
        )


class ArtifactManifest(BaseModel):
    name: str
    version: str
    files: dict[str, str]
    input_shape: list[int]
    embedding_dim: int | None = None
    preprocessing: dict[str, Any] = Field(default_factory=dict)
    metrics: dict[str, float] = Field(default_factory=dict)
    dataset_sha256: str
    embedding_version: str | None = None
    created_at: str = ""


def compute_sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65_536), b""):
            h.update(chunk)
    return h.hexdigest()


@runtime_checkable
class IArtifactLoader(Protocol):
    def load(self, name: str, version: str) -> tuple[ArtifactManifest, Path]: ...


class VerifiedArtifactLoader:
    """Verifies SHA-256 hashes of all manifest files, embedding_dim, and preprocessing."""

    def __init__(self, artifact_root: Path, *, expected_embedding_dim: int = 512) -> None:
        self._root = artifact_root
        self._expected_dim = expected_embedding_dim

    def artifact_dir(self, name: str, version: str) -> Path:
        return self._root / name / version

    def load(self, name: str, version: str) -> tuple[ArtifactManifest, Path]:
        base = self.artifact_dir(name, version)
        manifest_path = base / "manifest.json"
        if not manifest_path.exists():
            raise ArtifactIntegrityError(
                f"Manifest missing for {name}@{version}",
                {"path": str(manifest_path)},
            )

        manifest = ArtifactManifest.model_validate_json(manifest_path.read_text(encoding="utf-8"))
        if manifest.name != name or manifest.version != version:
            raise ArtifactIntegrityError(
                f"Manifest identity mismatch: expected {name}@{version}, "
                f"got {manifest.name}@{manifest.version}"
            )

        if not manifest.preprocessing:
            raise ArtifactIntegrityError(
                f"Artifact {name}@{version} is missing required preprocessing config"
            )

        if manifest.embedding_dim is not None and manifest.embedding_dim != self._expected_dim:
            raise ArtifactIntegrityError(
                f"Artifact {name}@{version} embedding_dim {manifest.embedding_dim} "
                f"!= expected {self._expected_dim}"
            )

        if not manifest.files:
            raise ArtifactIntegrityError(f"Artifact {name}@{version} declares no files")

        for rel_path, expected_hash in manifest.files.items():
            file_path = base / rel_path
            if not file_path.exists():
                raise ArtifactIntegrityError(
                    f"Artifact file missing: {rel_path} for {name}@{version}"
                )
            actual_hash = compute_sha256(file_path)
            if actual_hash != expected_hash:
                raise ArtifactIntegrityError(
                    f"SHA-256 mismatch for {name}@{version}/{rel_path}",
                    {"expected": expected_hash, "actual": actual_hash},
                )

        return manifest, base
