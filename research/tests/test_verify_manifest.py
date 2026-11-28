from __future__ import annotations

import hashlib
import json
from pathlib import Path

from research.verify_manifest import Annotation, ManifestVerifier


def test_annotation_model() -> None:
    row = Annotation(
        camera="cam03",
        ts_ms=1731650123456,
        frame=3021,
        bbox=(10, 20, 110, 220),
        identity="P007",
        occluded=False,
        face_visible=True,
        annotator="A1",
    )
    assert row.identity == "P007"


def test_manifest_verifier_accepts_valid_and_rejects_overlap_or_bad_hash(
    tmp_path: Path,
) -> None:
    f1 = tmp_path / "cam01_s1.mp4"
    f2 = tmp_path / "cam02_s1.mp4"
    f1.write_bytes(b"sample-video-1")
    f2.write_bytes(b"sample-video-2")

    h1 = hashlib.sha256(f1.read_bytes()).hexdigest()
    h2 = hashlib.sha256(f2.read_bytes()).hexdigest()

    manifest = tmp_path / "manifest.json"
    manifest.write_text(
        json.dumps(
            {
                "version": 1,
                "files": [
                    {
                        "path": "cam01_s1.mp4",
                        "sha256": h1,
                        "split": "train",
                        "camera": "cam01",
                        "identities": ["P001"],
                    },
                    {
                        "path": "cam02_s1.mp4",
                        "sha256": h2,
                        "split": "test",
                        "camera": "cam02",
                        "identities": ["P002"],
                    },
                ],
            }
        ),
        encoding="utf-8",
    )

    assert ManifestVerifier(manifest, tmp_path).verify() == []

    # Overlap identity P001 in both train and test + wrong hash
    manifest.write_text(
        json.dumps(
            {
                "version": 1,
                "files": [
                    {
                        "path": "cam01_s1.mp4",
                        "sha256": "0" * 64,
                        "split": "train",
                        "camera": "cam01",
                        "identities": ["P001"],
                    },
                    {
                        "path": "cam02_s1.mp4",
                        "sha256": h2,
                        "split": "test",
                        "camera": "cam02",
                        "identities": ["P001"],
                    },
                ],
            }
        ),
        encoding="utf-8",
    )

    errors = ManifestVerifier(manifest, tmp_path).verify()
    assert len(errors) == 2
    assert any("SHA-256 mismatch" in e for e in errors)
    assert any("multiple splits" in e for e in errors)
