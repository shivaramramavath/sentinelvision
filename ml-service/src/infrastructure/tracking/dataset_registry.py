"""Dataset registry helper binding verified DatasetManifest versions to tracker runs."""

from __future__ import annotations

from src.infrastructure.tracking.manifest import DatasetManifest
from src.infrastructure.tracking.tracker import IExperimentTracker


class DatasetRegistry:
    def register(
        self,
        manifest: DatasetManifest,
        tracker: IExperimentTracker,
    ) -> dict[str, str]:
        tags = {
            "dataset_manifest_sha256": manifest.sha256,
            "dataset_manifest_version": str(manifest.version),
            "dataset_file_count": str(len(manifest.files)),
        }
        tracker.set_tags(tags)
        return tags
