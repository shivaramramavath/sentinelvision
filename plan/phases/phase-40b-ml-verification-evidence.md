# Phase 40b: ML verification evidence and trail vectors

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
The ML service computes the evidence the verification policy needs (similarity to previous sightings, runner-up margin, conflicts) and keeps per-case trail vectors. It makes no verification decision; the decision belongs to the NestJS verification module.

## Ready when (definition of ready)
- Phases 34, 37, 38, 39 and 40 done
- the sighting design from phase 42b agreed
- real multi-camera clips with known identities

## New phase in this version
- This phase was added to implement the latest decisions (multi-day route, automated verification, stored sighting images, self-learning).

## Architecture delta (what this phase changes in the system)
- ML gains verification evidence scorers and a per-case `trail` vector namespace; the decision stays in the API.

## Features delivered
- Similarity to the previous sighting (face always, body inside the clothing window), runner-up margin, conflict flags, compare endpoint.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- ML: `POST /trail/upsert`, `DELETE /trail`, `POST /compare`. Kafka: `matches.candidate` gains an optional `verification` block.

## Entities and data (Mongo, Redis, Pinecone, files)
- Pinecone: namespace `trail`. Redis: recent sightings cache.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/inference/matching/{trail_evidence,margin,conflicts}.py  ml-service/src/infrastructure/trail_store.py  ml-service/src/api/routes/{trail,compare}.py
contracts/events/matches.candidate.v1.json (updated)
```

## Task summary (each task ends with one commit)
1. Extend the matches.candidate event with an optional, additive verification evidence block (runnerUpMargin, conflicts, trail similarity to the previous sighting, elapsed time, framesAboveThreshold, quality summary); keep schemaVersion 1 and update schemas, validators and contract tests.
   - Commit: `feat(contracts): verification evidence fields`
2. Add TrailStore (Pinecone namespace trail, one vector per sighting and modality, ids {sightingId}:{modality}) with upsert and delete by sighting or by case, and the ML endpoints POST /trail/upsert and DELETE /trail.
   - Commit: `feat(ml): trail vector store`
3. Implement TrailEvidenceScorer extending BaseScorer: compare the track embeddings with the latest accepted sighting vectors of the case; body similarity counts only inside the clothing window (default 12 hours of elapsed time), face similarity always counts.
   - Commit: `feat(ml): trail evidence scorer`
4. Implement MarginScorer (best case against the second best case) and ConflictDetector (another case matching strongly on the same track, or a sighting of the same case at a distant camera at the same corrected time).
   - Commit: `feat(ml): margin and conflict evidence`
5. Add POST /compare that compares two uploaded images or two stored sighting ids and returns face similarity, Re-ID similarity and a plain-language note; it must use the same embedding code path as matching.
   - Commit: `feat(ml): compare endpoint`
6. Test on real clips: same person across cameras on the same day scores higher than different people; across a clothing change the body evidence is ignored; margin and conflict flags fire on known look-alike cases.
   - Commit: `test(ml): verification evidence tests`

## Detailed instructions (do these in order)
**Task 1: Evidence fields**
1. Edit `contracts/events/matches.candidate.v1.json` to add the optional `verification` object (all fields optional, no new required fields, `schemaVersion` stays 1). Mirror it in the pydantic model and in the ajv validator.
2. Add valid samples with and without the block and run the contract tests. Commit.

**Task 2: Trail store**
1. Implement `TrailStore` using the same Pinecone indexes and namespace `trail`; ids `{sightingId}:{modality}`; metadata `caseId`, `sightingId`, `cameraId`, `ts`, `embeddingVersion`.
2. `POST /trail/upsert {sightingId, caseId, cameraId, ts, images}` downloads the stored crops from allowlisted URLs, embeds them with the normal embedders and upserts. `DELETE /trail?sightingId=` and `?caseId=` delete by filter. Service token required. Commit.

**Task 3: Trail scorer**
1. `TrailEvidenceScorer(BaseScorer)` loads the latest accepted sighting vectors of the case (query by filter `caseId`, sort by `ts` in memory) and computes face and Re-ID similarity to the track embeddings.
2. Compute `elapsed_sec` using corrected UTC times; set `body_trusted` only if `elapsed_sec` is under `clothingWindowHours * 3600`. Ignore body similarity when untrusted. Commit.

**Task 4: Margin and conflicts**
1. `MarginScorer`: top case score minus second case score for the track; store in the evidence.
2. `ConflictDetector`: add `other_case_match` when a second case also exceeds the alert threshold, and `simultaneous_elsewhere` when Redis shows a recent sighting of the same case at a distant camera that is impossible given travel time. Commit.

**Task 5: Compare**
1. `POST /compare` accepts two images (multipart) or two sighting ids; fetch images for ids through the allowlisted signed URLs the API provides in the request.
2. Run detection, gating and embedding with the same stages as matching; return similarities and a note such as "Face matches; clothing differs". Commit.

**Task 6: Tests**
1. Use real annotated clips: same person across two cameras within the clothing window, same person after a clothing change (different day), and two look-alike people.
2. Assert the expected evidence and record the numbers in TESTING.md. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `ITrailStore`, `IEvidenceScorer`. Base classes: `BaseScorer`, `BaseModelPredictor` (embedders reused). Extends: `TrailEvidenceScorer`, `MarginScorer`, `ConflictDetector` extend `BaseScorer`.
- Injected: trail store, context cache, embedders. Overridden: `score`. Polymorphism: the evidence stage runs any scorer. Inheritance: all scorers share the contract of returning a typed evidence fragment.

## Database responsibility (which store and why)
Pinecone: `trail` namespace (vectors of stored sightings only). Redis: recent sightings cache for conflicts. MongoDB: not touched by ML.

## Implementation notes
- Optional evidence fields keep `schemaVersion` 1: old consumers ignore them. Do not change existing fields.
- Clothing window: body similarity to the previous sighting is trusted only when the elapsed time is under `clothingWindowHours` (default 12). Use UTC elapsed time, not calendar dates.
- Trail vectors belong to a case and are deleted with it. Only sightings stored by the API are embedded; nothing about non-matching people is added.

## Data schema
Pinecone namespace `trail` (same indexes as `active`): id `{sightingId}:{face|reid}`, metadata `caseId`, `sightingId`, `cameraId`, `ts`, `embeddingVersion`.
Event evidence block (JSON):
```json
"verification": { "runnerUpMargin": 0.21, "framesAboveThreshold": 3, "conflicts": ["other_case_match"],
  "trail": { "prevSightingId": "...", "faceSim": 0.71, "reidSim": 0.64, "elapsedSec": 1260, "bodyTrusted": true },
  "quality": { "bestFace": 0.82, "bestBody": 0.74 } }
```

## Types and contracts
```python
class TrailEvidence(BaseModel): prev_sighting_id: str | None; face_sim: float | None; reid_sim: float | None; elapsed_sec: int | None; body_trusted: bool
class VerificationEvidence(BaseModel): runner_up_margin: float; frames_above_threshold: int; conflicts: list[str]; trail: TrailEvidence | None; quality: dict[str, float]
class CompareRequest(BaseModel): image_a: str | None; image_b: str | None; sighting_a: str | None; sighting_b: str | None
class CompareResponse(BaseModel): face_sim: float | None; reid_sim: float | None; note: str
```

## Server changes
- `app/matching/{trail_evidence,margin,conflicts}.py`, `app/infra/trail_store.py`, routers `trail`, `compare`, update `emitter.py` and the schemas in `contracts/events/matches.candidate.v1.json`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy (scorers), Template Method (`BaseScorer`), Adapter (`TrailStore`), OCP (new evidence added without touching the fuse stage).

## Acceptance criteria (all must be shown with real output)
- the evidence block validates on both sides and old consumers still work
- trail vectors are created and removed with the case
- body similarity is ignored outside the clothing window
- compare returns the same similarity as the matcher for the same pair
- conflicts and margin are correct on annotated examples

## Rollback
ignore the optional evidence block; delete the trail namespace

## Docs to update
EVENTS (evidence fields), DATA_MODEL (trail namespace), API (ML routes), ARCHITECTURE, CODEMAP, FEATURES, TESTING, PROGRESS, CHANGELOG

## Do NOT
decide verification in ML, or store embeddings of people who are not part of a case

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
