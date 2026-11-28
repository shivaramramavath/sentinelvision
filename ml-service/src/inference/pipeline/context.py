"""Pipeline context dataclass passed across inference stages."""

from dataclasses import dataclass, field
from typing import Any


@dataclass
class PipelineContext:
    event_id: str
    camera_id: str
    ts_ms: int
    frame: Any | None = None
    data: dict[str, Any] = field(default_factory=dict)
    timings_ms: dict[str, float] = field(default_factory=dict)
