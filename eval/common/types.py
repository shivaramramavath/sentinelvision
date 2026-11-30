from __future__ import annotations

from pydantic import BaseModel


class EvalResult(BaseModel):
    """Canonical evaluation metric row for JSON output, MLflow, and TESTING.md."""

    date: str
    model: str
    weights_sha256: str
    dataset: str
    metric: str
    value: float
    hardware: str
    command: str

    def to_markdown_row(self) -> str:
        sha_short = self.weights_sha256[:12]
        return (
            f"| {self.date} | {self.model} | `{sha_short}` | {self.dataset} | "
            f"{self.metric} | {self.value:.4f} | {self.hardware} | `{self.command}` |"
        )
