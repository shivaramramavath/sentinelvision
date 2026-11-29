"""Score explanation objects for audit ledger and review UI."""

from __future__ import annotations

from pydantic import BaseModel

from src.inference.matching.case_score import CaseScore
from src.inference.matching.matcher import RawMatch


class ModalityExplanation(BaseModel):
    raw: float
    poseWeighted: float
    normalised: float | None = None
    poseBins: list[str]
    referenceCount: int
    warmingUp: bool


class ScoreExplanation(BaseModel):
    face: ModalityExplanation | None = None
    reid: ModalityExplanation | None = None


def build_modality_explanation(
    *,
    case_score: CaseScore,
    matches: list[RawMatch],
    query_pose: str,
) -> ModalityExplanation:
    raw_top = max((m.score for m in matches), default=0.0)
    ref_pose = matches[0].pose_bin if matches else "frontal"
    return ModalityExplanation(
        raw=round(raw_top, 4),
        poseWeighted=round(case_score.score, 4),
        normalised=(
            round(case_score.normalised, 4) if case_score.normalised is not None else None
        ),
        poseBins=[query_pose, ref_pose],
        referenceCount=len(matches),
        warmingUp=case_score.warming_up,
    )


def build_score_explanation(
    *,
    face: ModalityExplanation | None = None,
    reid: ModalityExplanation | None = None,
) -> ScoreExplanation:
    return ScoreExplanation(face=face, reid=reid)
