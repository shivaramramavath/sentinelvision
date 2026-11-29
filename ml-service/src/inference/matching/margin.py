"""MarginScorer: computes top-case minus runner-up-case score margin for a track."""

from __future__ import annotations

from src.inference.matching.base_scorer import BaseScorer, ScoreResult


class MarginScorer(BaseScorer):
    """Computes runner-up margin between top case and second-best case on a track."""

    name = "margin_scorer"

    def compute_margin(self, case_scores: dict[str, float], target_case_id: str) -> float:
        if not case_scores or target_case_id not in case_scores:
            return 0.0
        target_score = float(case_scores[target_case_id])
        others = [float(v) for cid, v in case_scores.items() if cid != target_case_id]
        if not others:
            return round(target_score, 4)
        return round(target_score - max(others), 4)

    def score(self, case_scores: dict[str, float], target_case_id: str) -> ScoreResult:
        margin = self.compute_margin(case_scores, target_case_id)
        return ScoreResult(
            score=margin,
            explanation={"runnerUpMargin": margin, "targetCaseId": target_case_id},
        )
