"""MLflow experiment tracker adapter."""

from __future__ import annotations

import platform
import subprocess
from pathlib import Path
from typing import Any, Literal

import mlflow

from src.infrastructure.tracking.tracker import validate_run_metadata


def resolve_git_sha() -> str:
    try:
        out = subprocess.check_output(
            ["git", "rev-parse", "HEAD"],
            stderr=subprocess.DEVNULL,
            text=True,
        )
        return out.strip()
    except Exception:
        return "unknown"


def resolve_hardware() -> str:
    return platform.machine() or platform.processor() or "cpu"


class MlflowTracker:
    def __init__(
        self,
        tracking_uri: str,
        experiment_name: str = "sentinelvision",
    ) -> None:
        self.tracking_uri = tracking_uri
        self.experiment_name = experiment_name
        mlflow.set_tracking_uri(tracking_uri)
        mlflow.set_experiment(experiment_name)

    def start_run(self, name: str, tags: dict[str, str]) -> str:
        enriched = {
            "git_sha": resolve_git_sha(),
            "hardware": resolve_hardware(),
            **tags,
        }
        validate_run_metadata(name, enriched)
        run = mlflow.start_run(run_name=name, tags=enriched)
        return str(run.info.run_id)

    def log_params(self, params: dict[str, Any]) -> None:
        mlflow.log_params(params)

    def log_metrics(self, metrics: dict[str, float], step: int | None = None) -> None:
        mlflow.log_metrics(metrics, step=step)

    def log_artifact(self, path: Path) -> None:
        mlflow.log_artifact(str(path))

    def set_tags(self, tags: dict[str, str]) -> None:
        mlflow.set_tags(tags)

    def end_run(self, status: Literal["FINISHED", "FAILED"] = "FINISHED") -> None:
        mlflow.end_run(status=status)
