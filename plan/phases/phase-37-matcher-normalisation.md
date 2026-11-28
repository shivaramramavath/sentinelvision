# Phase 37: Matcher, pose weighting and per-camera normalisation

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Per-track embeddings produce per-case similarity scores that are comparable across cameras.

## Ready when (definition of ready)
- Phases 11, 34, 36 done
- labelled calibration data from Phase 10

## Architecture delta (what this phase changes in the system)
- Adds matching and normalisation (scorers extend `BaseScorer`).

## Features delivered
- Pinecone matching, pose weights, case scores, per-camera statistics, score explanation.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None new.

## Entities and data (Mongo, Redis, Pinecone, files)
- Redis `stats:{cameraId}:{modality}`. Pinecone queries only.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/inference/matching/{base_scorer,matcher,pose_weights,case_score,camera_stats,explain}.py  ml-service/src/inference/pipeline/stages/match.py  ml-service/scripts/match_harness.py
```

## Task summary (each task ends with one commit)
1. IMatcher with PineconeMatcher querying sentinel-face and sentinel-reid (namespace active, topK 10), grouped by case, keeping the top two similarities per case and modality.
   - Commit: `feat(ml): watchlist matcher`
2. Pose-agreement weight omega in (0,1] from a config table by pose-bin distance; case score S = 0.5 * (s1 + s2).
   - Commit: `feat(ml): pose weighting and case score`
3. CameraStatsStore: Welford running mean and standard deviation of non-match similarities per camera and modality in Redis (scalars only); S_hat = (S - mu) / sigma; skip normalisation until at least 200 samples and flag the camera as warming up; document exactly what counts as a non-match sample.
   - Commit: `feat(ml): per-camera normalisation`
4. Score explanation object per candidate (raw, weighted, normalised, pose bins, warming-up flag) kept for audit and the review UI.
   - Commit: `feat(ml): score explanation`
5. Offline harness running matcher plus normalisation over the annotated validation set and reporting score distributions per camera.
   - Commit: `test(ml): matcher harness on real data`

## Detailed instructions (do these in order)
**Task 1: Matcher**
1. `PineconeMatcher implements IMatcher` queries both indexes, filters to namespace `active` and groups by case; keep the top two per case and modality. Commit.

**Task 2: Pose weights and case score**
1. `PoseWeightTable` returns omega for pose-bin pairs from config; `CaseScorer` computes `S = 0.5*(s1+s2)`. Commit.

**Task 3: Normalisation**
1. `RedisCameraStats implements ICameraStats` with Welford updates; `normalise` returns `(z, warming_up)`; require 200 samples. Document what counts as non-match. Commit.

**Task 4: Explanation**
1. Build the `ScoreExplanation` object for every case score. Commit.

**Task 5: Harness**
1. Run matcher plus normalisation on annotated validation recordings and plot score distributions per camera. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IMatcher`, `ICameraStats`. Base classes: `BaseModelPredictor` is not used (no model); a `BaseScorer` ABC with `score()` is used by `CaseScorer` and later scorers (temporal, plausibility).
- Extends: scorers extend `BaseScorer`. Injected: matcher, stats, pose table into `MatchStage extends Stage`. Polymorphism: scorers combined uniformly by the fuse stage. Inheritance: shared contract of returning a `ScoreResult` with explanation.

## Database responsibility (which store and why)
Pinecone: query only. Redis: per-camera statistics. MongoDB: none.

## Implementation notes
- Per camera normalisation uses only non-match scalars; define non-match as top-1 similarity below `non_match_ceiling` (config) or scores against cases not annotated as present during offline harness runs. Store counts so warm-up is explicit.
- Keep an explanation object with every score; it feeds the review UI wording.

## Data schema
Redis: `stats:{cameraId}:{modality}` hash `{ n, mean, m2 }` (Welford).
Score explanation (JSON, later stored on the Candidate):
```json
{ "face": { "raw": 0.61, "poseWeighted": 0.55, "normalised": 2.1, "poseBins": ["frontal","frontal"], "referenceCount": 3 },
  "reid": { "raw": 0.72, "poseWeighted": 0.70, "normalised": 1.4, "warmingUp": false } }
```

## Types and contracts
```python
class CaseScore(BaseModel): case_id: str; modality: Literal["face","reid"]; s1: float; s2: float; score: float; normalised: float | None; warming_up: bool; pose_weight: float
class IMatcher(Protocol):
    def match(self, modality: str, embedding: np.ndarray, top_k: int = 10) -> list[RawMatch]: ...
class ICameraStats(Protocol):
    def update(self, camera_id: str, modality: str, value: float) -> None
    def normalise(self, camera_id: str, modality: str, value: float) -> tuple[float | None, bool]  # (z, warming_up)
```

## Server changes
- `app/matching/{matcher,pose_weights,case_score,camera_stats,explain}.py`, harness `scripts/match_harness.py`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy (pose weighting table, normaliser), Adapter (Pinecone matcher), SRP (matching vs normalising vs explaining), OCP.

## Acceptance criteria (all must be shown with real output)
- formulas unit-tested with hand-computed values
- on real footage enrolled persons score visibly higher than others
- normalisation narrows the per-camera distribution gap
- per-track Pinecone query p95 under 150 ms

## Rollback
disable matching; the pipeline still tracks

## Docs to update
DATA_FLOW, DATA_MODEL (stats keys), CODEMAP, DECISIONS, TESTING (distributions), FEATURES, PROGRESS, CHANGELOG

## Do NOT
emit candidates

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
