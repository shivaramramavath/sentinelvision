"""CaseScorer (extends BaseScorer) computing S = 0.5 * (s1 + s2) with pose weights."""

from __future__ import annotations

from pydantic import BaseModel

from src.inference.matching.base_scorer import BaseScorer, ScoreResult
from src.inference.matching.matcher import RawMatch
from src.inference.matching.pose_weights import PoseWeightTable
from src.infrastructure.pinecone_store import Modality


class CaseScore(BaseModel):
    case_id: str
    modality: Modality
    s1: float
    s2: float
    score: float
    normalised: float | None = None
    warming_up: bool = True
    pose_weight: float


class CaseScorer(BaseScorer):
    """Computes pose-weighted top-2 similarity average S = 0.5 * (s1 + s2)."""

    name = "case_scorer"

    def __init__(self, pose_table: PoseWeightTable | None = None) -> None:
        self._pose_table = pose_table or PoseWeightTable()

    def score_case(
        self,
        *,
        case_id: str,
        modality: Modality,
        query_pose: str,
        matches: list[RawMatch],
    ) -> CaseScore:
        if not matches:
            return CaseScore(
                case_id=case_id,
                modality=modality,
                s1=0.0,
                s2=0.0,
                score=0.0,
                normalised=None,
                warming_up=True,
                pose_weight=1.0,
            )

        weighted: list[tuple[float, float]] = []
        for m in matches:
            omega = self._pose_table.weight(query_pose, m.pose_bin)
            weighted.append((m.score * omega, omega))

        weighted.sort(key=lambda item: item[0], reverse=True)
        s1, w1 = weighted[0]
        s2, _w2 = weighted[1] if len(weighted) > 1 else weighted[0]
        combined = 0.5 * (s1 + s2)

        return CaseScore(
            case_id=case_id,
            modality=modality,
            s1=s1,
            s2=s2,
            score=combined,
            normalised=None,
            warming_up=True,
            pose_weight=w1,
        )

    def score(
        self,
        *,
        case_id: str,
        modality: Modality,
        query_pose: str,
        matches: list[RawMatch],
    ) -> ScoreResult:
        cs = self.score_case(
            case_id=case_id,
            modality=modality,
            query_pose=query_pose,
            matches=matches,
        )
        return ScoreResult(
            score=cs.score,
            normalised=cs.normalised,
            warming_up=cs.warming_up,
            explanation={
                "caseId": cs.case_id,
                "modality": cs.modality,
                "s1": cs.s1,
                "s2": cs.s2,
                "poseWeight": cs.pose_weight,
            },
        )
