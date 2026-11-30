"""Pending artifact registration (never activates weights in production)."""

from __future__ import annotations

from pydantic import BaseModel

from src.workers.training.gates import GateReport


class PendingArtifactRecord(BaseModel):
    registered: bool
    status: str
    model_version: str | None = None
    gate_report: GateReport
    notify_admins: bool


def register_pending_artifact(
    *,
    model_version: str,
    gate_report: GateReport,
) -> PendingArtifactRecord:
    """Registers a candidate artifact as pending only if all evaluation gates pass."""
    if not gate_report.passed:
        return PendingArtifactRecord(
            registered=False,
            status="rejected",
            model_version=None,
            gate_report=gate_report,
            notify_admins=True,
        )
    return PendingArtifactRecord(
        registered=True,
        status="pending",
        model_version=model_version,
        gate_report=gate_report,
        notify_admins=True,
    )
