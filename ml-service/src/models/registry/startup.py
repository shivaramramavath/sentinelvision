"""Startup loader & live reload for verified active model artifacts."""

from __future__ import annotations

import logging
from dataclasses import dataclass, field
from pathlib import Path

from src.models.classical.fusion.artifact_loader import (
    FusionArtifactLoader,
    LoadedFusionBundle,
)
from src.models.registry.loader import ArtifactIntegrityError, VerifiedArtifactLoader
from src.models.registry.mlflow_registry import MlflowModelRegistry

logger = logging.getLogger(__name__)


@dataclass
class StartupRegistryState:
    artifact_registry: MlflowModelRegistry
    active_versions: dict[str, str] = field(default_factory=dict)
    integrity_errors: dict[str, str] = field(default_factory=dict)
    fusion_bundle: LoadedFusionBundle | None = None


def load_and_verify_active_artifacts(
    model_dir: Path,
    *,
    expected_embedding_dim: int = 512,
) -> StartupRegistryState:
    registry_root = model_dir / "registry"
    loader = VerifiedArtifactLoader(registry_root, expected_embedding_dim=expected_embedding_dim)
    registry = MlflowModelRegistry(registry_root, loader)

    active_versions: dict[str, str] = {}
    integrity_errors: dict[str, str] = {}

    records = registry.list()
    model_names = sorted({r.name for r in records if r.status == "active"})
    for name in model_names:
        try:
            loaded = registry.get_active(name)
            active_versions[name] = loaded.version
        except ArtifactIntegrityError as exc:
            logger.error("Artifact integrity failed for %s: %s", name, exc)
            integrity_errors[name] = exc.message
        except Exception as exc:
            logger.error("Failed loading active artifact for %s: %s", name, exc)
            integrity_errors[name] = str(exc)

    fusion_bundle = FusionArtifactLoader.load_active(model_dir / "fusion")
    return StartupRegistryState(
        artifact_registry=registry,
        active_versions=active_versions,
        integrity_errors=integrity_errors,
        fusion_bundle=fusion_bundle,
    )
