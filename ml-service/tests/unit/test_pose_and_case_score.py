"""Hand-computed unit tests for PoseWeightTable and CaseScorer."""

from __future__ import annotations

import pytest

from src.inference.matching.case_score import CaseScorer
from src.inference.matching.matcher import RawMatch
from src.inference.matching.pose_weights import PoseWeightTable


def test_pose_weight_table_symmetric_and_bounded() -> None:
    table = PoseWeightTable()
    assert table.weight("frontal", "frontal") == 1.0
    assert table.weight("frontal", "left") == 0.88
    assert table.weight("left", "frontal") == 0.88
    assert 0.0 < table.weight("frontal", "back") <= 1.0


def test_case_scorer_computes_hand_verified_top_two_average() -> None:
    scorer = CaseScorer(PoseWeightTable())
    matches = [
        RawMatch(reference_id="r1", case_id="c1", modality="face", score=0.80, pose_bin="frontal"),
        RawMatch(reference_id="r2", case_id="c1", modality="face", score=0.50, pose_bin="back"),
    ]
    # s1 = 0.80 * 1.00 = 0.80, s2 = 0.50 * 0.50 = 0.25 -> S = 0.5 * (0.80 + 0.25) = 0.525
    cs = scorer.score_case(case_id="c1", modality="face", query_pose="frontal", matches=matches)
    assert cs.s1 == pytest.approx(0.80, abs=1e-6)
    assert cs.s2 == pytest.approx(0.25, abs=1e-6)
    assert cs.score == pytest.approx(0.525, abs=1e-6)
    assert cs.pose_weight == 1.0

    # Single-match fallback: s2 == s1.
    single = scorer.score_case(
        case_id="c1",
        modality="face",
        query_pose="frontal",
        matches=[matches[0]],
    )
    assert single.score == pytest.approx(0.80, abs=1e-6)
