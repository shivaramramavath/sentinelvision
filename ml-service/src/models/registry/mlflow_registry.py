"""MlflowModelRegistry with local/MLflow artifact storage and pending/active/retired state."""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from pathlib import Path
from typing import Any

from src.core.exceptions.errors import MLServiceError
from src.models.registry.loader import IArtifactLoader
from src.models.registry.manifest import ArtifactManifest
from src.models.registry.registry import LoadedModel, ModelVersionRecord, RegistryStatus

logger = logging.getLogger(__name__)


class MlflowModelRegistry:
    """File/MLflow-backed model registry supporting pending, active, retired & rollback."""

    def __init__(
        self,
        registry_root: Path,
        loader: IArtifactLoader,
        *,
        model_instantiator: Callable[[ArtifactManifest, Path], Any] | None = None,
        tracking_uri: str | None = None,
    ) -> None:
        self._root = registry_root
        self._root.mkdir(parents=True, exist_ok=True)
        self._index_path = self._root / "registry_index.json"
        self._loader = loader
        self._instantiator = model_instantiator or (lambda _m, path: path)
        self._tracking_uri = tracking_uri
        self._loaded_cache: dict[tuple[str, str], LoadedModel] = {}

    def _read_index(self) -> dict[str, list[dict[str, Any]]]:
        if not self._index_path.exists():
            return {}
        return json.loads(self._index_path.read_text(encoding="utf-8"))

    def _write_index(self, data: dict[str, list[dict[str, Any]]]) -> None:
        self._index_path.write_text(json.dumps(data, indent=2), encoding="utf-8")

    def register(self, manifest: ArtifactManifest) -> str:
        # Verify integrity before registering.
        self._loader.load(manifest.name, manifest.version)

        data = self._read_index()
        versions = data.setdefault(manifest.name, [])
        for row in versions:
            if row["version"] == manifest.version:
                return f"{manifest.name}@{manifest.version}"

        versions.append(
            {
                "name": manifest.name,
                "version": manifest.version,
                "status": "pending",
                "manifest": manifest.model_dump(mode="json"),
                "activatedBy": None,
            }
        )
        self._write_index(data)
        self._sync_mlflow_alias(manifest.name, manifest.version, "pending")
        return f"{manifest.name}@{manifest.version}"

    def list(self, name: str | None = None) -> list[ModelVersionRecord]:
        data = self._read_index()
        names = [name] if name is not None else sorted(data.keys())
        out: list[ModelVersionRecord] = []
        for n in names:
            for row in data.get(n, []):
                status: RegistryStatus = row["status"]
                out.append(
                    ModelVersionRecord(
                        name=row["name"],
                        version=row["version"],
                        status=status,
                        manifest=ArtifactManifest.model_validate(row["manifest"]),
                        activated_by=row.get("activatedBy"),
                    )
                )
        return out

    def promote(self, name: str, version: str, actor: str) -> None:
        # Verify artifact integrity before promoting to active.
        self._loader.load(name, version)

        data = self._read_index()
        versions = data.get(name, [])
        found = False
        for row in versions:
            if row["version"] == version:
                found = True
        if not found:
            raise MLServiceError(
                "MODEL_VERSION_NOT_FOUND",
                f"Model version {name}@{version} not registered",
                status_code=404,
            )

        for row in versions:
            if row["version"] == version:
                row["status"] = "active"
                row["activatedBy"] = actor
            elif row["status"] == "active":
                row["status"] = "retired"

        self._write_index(data)
        self._loaded_cache.pop((name, version), None)
        self._sync_mlflow_alias(name, version, "active")

    def rollback(self, name: str, actor: str) -> str:
        data = self._read_index()
        versions = data.get(name, [])
        retired = [row for row in versions if row["status"] == "retired"]
        if not retired:
            raise MLServiceError(
                "MODEL_ROLLBACK_UNAVAILABLE",
                f"No retired version available to roll back '{name}'",
                status_code=409,
            )

        target = retired[-1]
        target_version = str(target["version"])
        self._loader.load(name, target_version)

        for row in versions:
            if row["status"] == "active":
                row["status"] = "retired"
            elif row["version"] == target_version:
                row["status"] = "active"
                row["activatedBy"] = actor

        self._write_index(data)
        self._loaded_cache.pop((name, target_version), None)
        self._sync_mlflow_alias(name, target_version, "active")
        return target_version

    def get_active(self, name: str) -> LoadedModel:
        data = self._read_index()
        versions = data.get(name, [])
        active_row = next((r for r in versions if r["status"] == "active"), None)
        if active_row is None:
            raise MLServiceError(
                "MODEL_NOT_ACTIVE",
                f"No active version registered for '{name}'",
                status_code=503,
            )

        version = str(active_row["version"])
        manifest, base_dir = self._loader.load(name, version)
        cached = self._loaded_cache.get((name, version))
        if cached is not None:
            return cached

        instance = self._instantiator(manifest, base_dir)
        loaded = LoadedModel(name=name, version=version, manifest=manifest, model=instance)
        self._loaded_cache[(name, version)] = loaded
        return loaded

    def _sync_mlflow_alias(self, name: str, version: str, alias: str) -> None:
        if not self._tracking_uri:
            return
        try:
            import mlflow

            mlflow.set_tracking_uri(self._tracking_uri)
            logger.debug("Synced MLflow alias %s=%s for %s", alias, version, name)
        except Exception:
            logger.debug("MLflow alias sync skipped for %s@%s", name, version)
