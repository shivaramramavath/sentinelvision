"""Verify research dataset manifest SHA-256 hashes and split identity disjointness."""

from __future__ import annotations

import hashlib
import json
import sys
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, Field

SplitName = Literal["train", "validation", "calibration", "test"]


class Annotation(BaseModel):
    camera: str = Field(min_length=1)
    ts_ms: int = Field(ge=0)
    frame: int = Field(ge=0)
    bbox: tuple[int, int, int, int]
    identity: str = Field(min_length=1)
    occluded: bool
    face_visible: bool
    annotator: str = Field(min_length=1)


class ManifestFileEntry(BaseModel):
    path: str = Field(min_length=1)
    sha256: str = Field(min_length=64, max_length=64)
    split: SplitName
    camera: str = Field(min_length=1)
    identities: list[str] = Field(default_factory=list)


class DatasetManifest(BaseModel):
    version: int = Field(ge=1)
    files: list[ManifestFileEntry]


class ManifestVerifier:
    def __init__(self, manifest_path: Path, data_root: Path | None = None) -> None:
        self.manifest_path = manifest_path
        self.data_root = data_root or manifest_path.parent

    def verify(self) -> list[str]:
        errors: list[str] = []
        raw = json.loads(self.manifest_path.read_text(encoding="utf-8"))
        manifest = DatasetManifest.model_validate(raw)

        identity_splits: dict[str, set[SplitName]] = {}

        for entry in manifest.files:
            file_path = self.data_root / entry.path
            if not file_path.is_file():
                errors.append(f"Missing file: {entry.path}")
            else:
                digest = hashlib.sha256(file_path.read_bytes()).hexdigest()
                if digest.lower() != entry.sha256.lower():
                    errors.append(
                        f"SHA-256 mismatch for {entry.path}: expected {entry.sha256}, got {digest}"
                    )

            for identity in entry.identities:
                identity_splits.setdefault(identity, set()).add(entry.split)

        for identity, splits in sorted(identity_splits.items()):
            if len(splits) > 1:
                errors.append(
                    f"Identity {identity} appears in multiple splits: {sorted(splits)}"
                )

        return errors


def main(argv: list[str]) -> int:
    if len(argv) < 2:
        print("Usage: python research/verify_manifest.py <manifest.json> [data_root]")
        return 1

    manifest_path = Path(argv[1])
    data_root = Path(argv[2]) if len(argv) >= 3 else manifest_path.parent
    errors = ManifestVerifier(manifest_path, data_root).verify()
    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1

    print(f"Manifest verified: {manifest_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
