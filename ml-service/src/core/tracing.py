"""Trace context propagation helpers for FastAPI & background workers."""

from __future__ import annotations

import re
import secrets
from contextvars import ContextVar

TRACEPARENT_RE = re.compile(r"^00-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$", re.IGNORECASE)

trace_id_var: ContextVar[str] = ContextVar("trace_id", default="")
traceparent_var: ContextVar[str] = ContextVar("traceparent", default="")


def parse_or_create_traceparent(header: str | None) -> tuple[str, str]:
    if header:
        match = TRACEPARENT_RE.match(header.strip())
        if match:
            return match.group(1).lower(), header.strip().lower()
    trace_id = secrets.token_hex(16)
    span_id = secrets.token_hex(8)
    return trace_id, f"00-{trace_id}-{span_id}-01"
