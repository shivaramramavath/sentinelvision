from __future__ import annotations

import hashlib
import json
from pathlib import Path

import mlflow
import pytest

from src.infrastructure.tracking.dataset_registry import DatasetRegistry
from src.infrastructure.tracking.manifest import DatasetManifest
from src.infrastructure.tracking.mlflow_tracker import MlflowTracker
from src.infrastructure.tracking.tracker import NullExperimentTracker


def test_run_naming_and_tag_validation() -> None:
    tracker = NullExperimentTracker()
    with pytest.raises(ValueError, match="must match convention"):
        tracker.start_run(
            "bad-run-name",
            {
                "task": "spike",
                "model": "osnet",
                "dataset": "v1",
                "dataset_manifest_sha256": "a" * 64,
                "git_sha": "abc",
                "seed": "42",
                "hardware": "cpu",
            },
        )

    with pytest.raises(ValueError, match="missing required keys"):
        tracker.start_run("spike/osnet/v1/20261128-1", {"task": "spike"})


def test_dataset_manifest_load_and_tamper_detection(tmp_path: Path) -> None:
    clip = tmp_path / "cam01.mp4"
    clip.write_bytes(b"real-bytes")
    digest = hashlib.sha256(clip.read_bytes()).hexdigest()

    manifest_path = tmp_path / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "version": 1,
                "files": [
                    {
                        "path": "cam01.mp4",
                        "sha256": digest,
                        "split": "validation",
                        "camera": "cam01",
                    }
                ],
            }
        ),
        encoding="utf-8",
    )

    loaded = DatasetManifest.load(manifest_path, tmp_path)
    assert len(loaded.sha256) == 64

    # Modify file -> must fail verification
    clip.write_bytes(b"tampered-bytes")
    with pytest.raises(ValueError, match="Hash mismatch"):
        DatasetManifest.load(manifest_path, tmp_path)


def test_mlflow_tracker_logs_params_metrics_artifact_and_dataset_hash(
    tmp_path: Path,
) -> None:
    clip = tmp_path / "cam01.mp4"
    clip.write_bytes(b"clip-data")
    digest = hashlib.sha256(clip.read_bytes()).hexdigest()

    manifest_path = tmp_path / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "version": 1,
                "files": [
                    {
                        "path": "cam01.mp4",
                        "sha256": digest,
                        "split": "validation",
                        "camera": "cam01",
                    }
                ],
            }
        ),
        encoding="utf-8",
    )
    manifest = DatasetManifest.load(manifest_path, tmp_path)

    artifact = tmp_path / "metrics.csv"
    artifact.write_text("auc,eer\n0.95,0.05\n", encoding="utf-8")

    db_path = tmp_path / "mlflow.db"
    tracking_uri = f"sqlite:///{db_path.as_posix()}"
    tracker = MlflowTracker(tracking_uri=tracking_uri, experiment_name="test-exp")

    run_id = tracker.start_run(
        "spike/osnet/v1/20261128-1",
        {
            "task": "spike",
            "model": "osnet",
            "dataset": "v1",
            "dataset_manifest_sha256": manifest.sha256,
            "seed": "42",
        },
    )
    DatasetRegistry().register(manifest, tracker)
    tracker.log_params({"batch_size": 16, "seed": 42})
    tracker.log_metrics({"auc": 0.95, "eer": 0.05}, step=1)
    tracker.log_artifact(artifact)
    tracker.end_run("FINISHED")

    client = mlflow.tracking.MlflowClient(tracking_uri=tracking_uri)
    run = client.get_run(run_id)
    assert run.data.params["seed"] == "42"
    assert run.data.metrics["auc"] == 0.95
    assert run.data.tags["dataset_manifest_sha256"] == manifest.sha256
    assert run.data.tags["git_sha"]
