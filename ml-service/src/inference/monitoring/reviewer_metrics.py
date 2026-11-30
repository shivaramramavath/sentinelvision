"""Reviewer-based precision and hard-negative rate (no recall without ground truth)."""

from __future__ import annotations

from pydantic import BaseModel

REVIEWER_BIAS_NOTE = (
    "Reviewer precision is biased because only flagged candidates are reviewed; "
    "recall and accuracy cannot be measured without labelled ground truth."
)


class ReviewerMetrics(BaseModel):
    confirmed: int
    rejected: int
    reviewed_count: int
    reviewer_precision: float | None
    hard_negative_rate: float | None
    bias_note: str = REVIEWER_BIAS_NOTE


def compute_reviewer_metrics(confirmed: int, rejected: int) -> ReviewerMetrics:
    reviewed = max(0, confirmed) + max(0, rejected)
    if reviewed == 0:
        return ReviewerMetrics(
            confirmed=0,
            rejected=0,
            reviewed_count=0,
            reviewer_precision=None,
            hard_negative_rate=None,
        )
    precision = round(max(0, confirmed) / reviewed, 6)
    hn_rate = round(max(0, rejected) / reviewed, 6)
    return ReviewerMetrics(
        confirmed=confirmed,
        rejected=rejected,
        reviewed_count=reviewed,
        reviewer_precision=precision,
        hard_negative_rate=hn_rate,
    )
