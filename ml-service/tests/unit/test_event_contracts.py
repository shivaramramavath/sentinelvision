from __future__ import annotations

import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from src.core.types.events import validate_event

SAMPLES_ROOT = Path(__file__).resolve().parents[3] / "contracts" / "events" / "samples"
TOPICS = [
    "frames.raw",
    "tracks.updated",
    "matches.candidate",
    "candidates.emitted",
    "camera.events",
    "audit.events",
]


@pytest.mark.parametrize("topic", TOPICS)
def test_event_contract_samples(topic: str) -> None:
    topic_dir = SAMPLES_ROOT / topic
    valid_payload = json.loads((topic_dir / "valid.json").read_text(encoding="utf-8"))
    model = validate_event(f"{topic}.v1", valid_payload)
    assert model.schemaVersion == 1

    invalid_files = sorted(topic_dir.glob("invalid-*.json"))
    assert len(invalid_files) > 0
    for invalid_file in invalid_files:
        invalid_payload = json.loads(invalid_file.read_text(encoding="utf-8"))
        with pytest.raises((ValidationError, ValueError)):
            validate_event(f"{topic}.v1", invalid_payload)
