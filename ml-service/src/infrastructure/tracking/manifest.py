"""Dataset manifest verification and canonical SHA-256 computation."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field


class ManifestFile(BaseModel):
    path: str = Field(min_length=1)
    sha256: str = Field(min_length=64, max_length=64)
    split: Literal["train", "validation", "calibration", "test"]
    camera: str = Field(min_length=1)


class DatasetManifest(BaseModel):
    version: int = Field(ge=1)
    files: list[ManifestFile]
    sha256: str

    @classmethod
    def load(cls, path: Path, data_root: Path | None = None) -> DatasetManifest:
        raw_bytes = path.read_bytes()
        manifest_sha256 = hashlib.sha256(raw_bytes).hexdigest()
        payload = json.loads(raw_bytes.decode("utf-8"))
        files = [ManifestFile.model_validate(item) for item in payload.get("files", [])]

        root = data_root or path.parent
        for item in files:
            target = root / item.path
            if not target.is_file():
                raise FileNotFoundError(f"Manifest file missing: {target}")
            actual = hashlib.sha256(target.read_bytes()).hexdigest()
            if actual.lower() != item.sha256.lower():
                raise ValueError(
                    f"Hash mismatch for {item.path}: expected {item.sha256}, got {actual}"
                )

        return cls(
            version=int(payload["version"]),
            files=files,
            sha256=manifest_sha256,
        )
