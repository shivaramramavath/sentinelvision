"""Experiment tracker interface, run naming convention, and null test adapter."""

from __future__ import annotations

import re
from pathlib import Path
from typing import Any, Literal, Protocol

RUN_NAME_RE = re.compile(r"^[a-z0-9_-]+/[a-z0-9_.-]+/[a-z0-9_.-]+/\d{8}-\d+$")
REQUIRED_RUN_TAGS = (
    "task",
    "model",
    "dataset",
    "dataset_manifest_sha256",
    "git_sha",
    "seed",
    "hardware",
)


def validate_run_metadata(name: str, tags: dict[str, str]) -> None:
    if not RUN_NAME_RE.match(name):
        raise ValueError(
            f"Run name '{name}' must match convention 'task/model/dataset/YYYYMMDD-n'"
        )
    missing = [tag for tag in REQUIRED_RUN_TAGS if not tags.get(tag)]
    if missing:
        raise ValueError(f"Run tags missing required keys: {missing}")


class IExperimentTracker(Protocol):
    def start_run(self, name: str, tags: dict[str, str]) -> str: ...

    def log_params(self, params: dict[str, Any]) -> None: ...

    def log_metrics(
        self, metrics: dict[str, float], step: int | None = None
    ) -> None: ...

    def log_artifact(self, path: Path) -> None: ...

    def set_tags(self, tags: dict[str, str]) -> None: ...

    def end_run(self, status: Literal["FINISHED", "FAILED"] = "FINISHED") -> None: ...


class NullExperimentTracker:
    """In-memory tracker for fast unit tests without a running MLflow server."""

    def __init__(self) -> None:
        self.runs: list[dict[str, Any]] = []
        self._active: dict[str, Any] | None = None

    def start_run(self, name: str, tags: dict[str, str]) -> str:
        validate_run_metadata(name, tags)
        run_id = f"null-run-{len(self.runs) + 1}"
        self._active = {
            "run_id": run_id,
            "name": name,
            "tags": dict(tags),
            "params": {},
            "metrics": [],
            "artifacts": [],
            "status": "RUNNING",
        }
        self.runs.append(self._active)
        return run_id

    def log_params(self, params: dict[str, Any]) -> None:
        if self._active is not None:
            self._active["params"].update(params)

    def log_metrics(self, metrics: dict[str, float], step: int | None = None) -> None:
        if self._active is not None:
            self._active["metrics"].append({"step": step, **metrics})

    def log_artifact(self, path: Path) -> None:
        if self._active is not None:
            self._active["artifacts"].append(str(path))

    def set_tags(self, tags: dict[str, str]) -> None:
        if self._active is not None:
            self._active["tags"].update(tags)

    def end_run(self, status: Literal["FINISHED", "FAILED"] = "FINISHED") -> None:
        if self._active is not None:
            self._active["status"] = status
            self._active = None
