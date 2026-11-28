# Phase 51e: Shadow mode and promotion

**Part 8: Speed and UX quality** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
New models prove themselves next to the active model before anyone activates them.

## Ready when (definition of ready)
- Phases 39b, 51b and 51d done

## New phase in this version
- This phase was added to implement the latest decisions (multi-day route, automated verification, stored sighting images, self-learning).

## Architecture delta (what this phase changes in the system)
- Adds shadow mode and promotion with optional auto-activation and Re-ID reindexing.

## Features delivered
- Candidate model runs next to the active one; reports, gates, approval, rollback.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /admin/models/shadow`, `POST /admin/models/:name/:version/promote`, `POST /admin/models/:name/:version/reject`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `shadow_reports`. Pinecone versioned indexes.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/inference/shadow/{runner,recorder}.py
backend/modules/models/{shadow.service,promotion.service,reindex.processor}.ts
frontend/src/features/admin/components/{shadow-chart,promotion-gates,promote-dialog}.tsx
```

## Task summary (each task ends with one commit)
1. Add shadow mode in the ML service: run the candidate model next to the active one on live frames, record the differences and emit nothing from the candidate.
   - Commit: `feat(ml): shadow mode`
2. Produce a daily shadow comparison report (agreement rate, score deltas, would-have-emitted counts, per camera) stored in Mongo.
   - Commit: `feat(models): shadow reports`
3. Implement the promotion gates (minimum shadow days, no regression, admin approval with step-up).
   - Commit: `feat(models): promotion gates`
4. Add the optional auto-activation setting for calibration and fusion artifacts only (default manual); a Re-ID artifact always needs approval.
   - Commit: `feat(models): optional auto activation`
5. Implement the Re-ID activation flow with re-embedding of references, trail vectors and hard negatives into a new index, a parity check, a blue and green swap and rollback.
   - Commit: `feat(models): reid activation with reindex`
6. Build the Shadow tab on the admin Models page with comparison charts and Promote and Reject actions.
   - Commit: `feat(web): shadow tab`

## Detailed instructions (do these in order)
**Task 1: Shadow mode**
1. `ShadowRunner` loads the candidate model through the verified loader (not activated), embeds the same crops as the active pipeline, and records agreement.
2. Nothing from the candidate is written to Pinecone or emitted. Commit.

**Task 2: Reports**
1. A daily job aggregates `ShadowResult`s into a `ShadowReport` per candidate version and camera. Commit.

**Task 3: Promotion gates**
1. `PromotionService.canPromote(version)` checks minimum shadow days, no regression in the report, gates from 51d and that an approver is present. Commit.

**Task 4: Optional auto activation**
1. Setting `autoActivateCalibration` (default off). When on and every gate passes, activate calibration and fusion artifacts through the registry with an audit entry marked `auto`. Re-ID is never auto-activated. Commit.

**Task 5: Re-ID activation**
1. `ReindexProcessor` re-embeds all references, `trail` and `hardneg` vectors into a new versioned index from stored images, runs a parity query on a sample, then swaps `ACTIVE_VECTOR_INDEX`. Keep the old index until confirmed. Commit.

**Task 6: Shadow tab**
1. Build charts and the promote dialog. Test promote and reject end to end. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IShadowRunner`, `IPromotionPolicy`. Base classes: `BaseService`, `BaseProcessor`, `BaseCommand`. Extends: `ReindexProcessor extends BaseProcessor`; `PromoteCommand`, `RejectCommand` extend `BaseCommand`.
- Injected: registry, vector store, settings. Polymorphism: promotion policy swappable.

## Database responsibility (which store and why)
MongoDB: shadow reports and model versions. Pinecone: new versioned index. Redis: pub/sub for model changes. MLflow: registry.

## Frontend rendering and component boundaries
- Shadow tab: client chart islands loaded dynamically; skeleton and empty states ("Not enough shadow data yet").

## Implementation notes
- Shadow mode embeds with both models on the same crop and compares; it never writes vectors or emits events from the candidate model.
- Calibration and fusion artifacts can auto-activate only if the setting is on and every gate passes; Re-ID artifacts always need approval.
- Re-ID promotion re-embeds references, `trail` and `hardneg` into a new index from stored images, checks parity on a sample, then swaps `ACTIVE_VECTOR_INDEX`.

## Data schema
`ShadowReport` (Mongo, daily): `{ date, candidateVersion, agreementRate, scoreDeltaMean, wouldEmit, activeEmit, perCamera }`.

## Types and contracts
```python
class ShadowResult(BaseModel): crop_id: str; active_score: float; candidate_score: float; agree: bool
class IShadowRunner(Protocol):
    def run(self, crop: Crop) -> ShadowResult
```

## Server changes
ML: `app/shadow/{runner,recorder}.py`; API: `modules/models/{shadow.service,promotion.service,reindex.processor}.ts`; routes `GET /admin/models/shadow`, `POST /admin/models/:name/:version/promote`, `POST /admin/models/:name/:version/reject`.

## Client changes
`frontend/src/features/admin/components/{shadow-chart,promotion-gates,promote-dialog}.tsx`.

## UI specification
Shadow tab: agreement chart, a gates checklist (days of shadow, no regression, approval), buttons Promote and Reject; the promote dialog explains a re-index when needed and requires step-up.

## SOLID and design patterns
- Strategy (`IShadowRunner`), Command (promote, reject), Template Method (reindex processor), Adapter (vector stores).

## Acceptance criteria (all must be shown with real output)
- the shadow model never emits candidates
- the report shows agreement and differences
- an artifact cannot be promoted before the minimum shadow period or with a failed gate
- Re-ID promotion re-embeds all vectors and keeps rollback working

## Rollback
roll back to the previous active version; keep the old index until the new one is proven

## Docs to update
ARCHITECTURE, RUNBOOK, API, DATA_MODEL, SECURITY, TESTING, CODEMAP, FEATURES, PROGRESS, CHANGELOG

## Do NOT
activate a model automatically if any gate failed

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
