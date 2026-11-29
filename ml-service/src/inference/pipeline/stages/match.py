"""MatchStage: queries watchlist, computes pose-weighted case scores, and normalises."""

from __future__ import annotations

from typing import Any

from src.inference.matching.camera_stats import ICameraStats, is_non_match_sample
from src.inference.matching.case_score import CaseScore, CaseScorer
from src.inference.matching.explain import (
    ModalityExplanation,
    build_modality_explanation,
    build_score_explanation,
)
from src.inference.matching.matcher import IMatcher, RawMatch, group_top_two_by_case
from src.inference.pipeline.context import PipelineContext
from src.inference.pipeline.stage import Stage
from src.infrastructure.pinecone_store import Modality
from src.workers.pipeline.track_state import TrackStateStore


class MatchStage(Stage):
    """Matches track embeddings against Pinecone active namespace (no candidate emission)."""

    name = "match"

    def __init__(
        self,
        matcher: IMatcher,
        case_scorer: CaseScorer,
        camera_stats: ICameraStats,
        track_store: TrackStateStore,
        *,
        top_k: int = 10,
        non_match_ceiling: float = 0.55,
    ) -> None:
        self._matcher = matcher
        self._case_scorer = case_scorer
        self._camera_stats = camera_stats
        self._track_store = track_store
        self._top_k = top_k
        self._non_match_ceiling = non_match_ceiling

    def _score_modality(
        self,
        *,
        camera_id: str,
        modality: Modality,
        embedding: Any,
        query_pose: str,
    ) -> tuple[dict[str, CaseScore], dict[str, ModalityExplanation]]:
        raw_matches = self._matcher.match(modality, embedding, top_k=self._top_k)
        grouped: dict[str, list[RawMatch]] = group_top_two_by_case(raw_matches)

        top1 = max((m.score for m in raw_matches), default=0.0)
        if raw_matches and is_non_match_sample(top1, non_match_ceiling=self._non_match_ceiling):
            self._camera_stats.update(camera_id, modality, top1)

        scores: dict[str, CaseScore] = {}
        explanations: dict[str, ModalityExplanation] = {}
        for case_id, items in grouped.items():
            cs = self._case_scorer.score_case(
                case_id=case_id,
                modality=modality,
                query_pose=query_pose,
                matches=items,
            )
            z, warming_up = self._camera_stats.normalise(camera_id, modality, cs.score)
            cs = cs.model_copy(update={"normalised": z, "warming_up": warming_up})
            scores[case_id] = cs
            explanations[case_id] = build_modality_explanation(
                case_score=cs,
                matches=items,
                query_pose=query_pose,
            )
        return scores, explanations

    def process(self, ctx: PipelineContext) -> PipelineContext:
        if ctx.data.get("skip"):
            ctx.data["match_results"] = []
            return ctx

        track_ids: list[str] = list(ctx.data.get("embedded_tracks", []))
        results: list[dict[str, Any]] = []

        for tid in track_ids:
            state = self._track_store.get(tid)
            if state is None:
                continue

            face_scores: dict[str, CaseScore] = {}
            face_expls: dict[str, ModalityExplanation] = {}
            if state.last_face_emb is not None:
                q_pose = state.best_faces[0].pose_bin if state.best_faces else "frontal"
                face_scores, face_expls = self._score_modality(
                    camera_id=ctx.camera_id,
                    modality="face",
                    embedding=state.last_face_emb,
                    query_pose=q_pose,
                )

            reid_scores: dict[str, CaseScore] = {}
            reid_expls: dict[str, ModalityExplanation] = {}
            if state.last_body_emb is not None:
                q_pose = state.best_bodies[0].pose_bin if state.best_bodies else "frontal"
                reid_scores, reid_expls = self._score_modality(
                    camera_id=ctx.camera_id,
                    modality="reid",
                    embedding=state.last_body_emb,
                    query_pose=q_pose,
                )

            all_cases = sorted(set(face_scores.keys()) | set(reid_scores.keys()))
            for case_id in all_cases:
                explanation = build_score_explanation(
                    face=face_expls.get(case_id),
                    reid=reid_expls.get(case_id),
                )
                results.append(
                    {
                        "trackId": tid,
                        "caseId": case_id,
                        "face": face_scores.get(case_id),
                        "reid": reid_scores.get(case_id),
                        "explanation": explanation.model_dump(exclude_none=True),
                    }
                )

        ctx.data["match_results"] = results
        return ctx
