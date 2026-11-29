"""Model registry interfaces and records."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Literal, Protocol, runtime_checkable

from src.models.registry.manifest import ArtifactManifest

RegistryStatus = Literal["pending", "active", "retired"]


@dataclass(frozen=True)
class ModelVersionRecord:
    name: str
    version: str
    status: RegistryStatus
    manifest: ArtifactManifest
    activated_by: str | None = None


@dataclass(frozen=True)
class LoadedModel:
    name: str
    version: str
    manifest: ArtifactManifest
    model: Any


@runtime_checkable
class IModelRegistry(Protocol):
    def register(self, manifest: ArtifactManifest) -> str: ...

    def get_active(self, name: str) -> LoadedModel: ...

    def list(self, name: str | None = None) -> list[ModelVersionRecord]: ...

    def promote(self, name: str, version: str, actor: str) -> None: ...

    def rollback(self, name: str, actor: str) -> str: ...
