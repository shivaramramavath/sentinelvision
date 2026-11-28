# Phase 58: Face and Re-ID model evaluation

**Part 10: Evaluation and delivery** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Reproducible accuracy numbers for the individual models.

## Ready when (definition of ready)
- Phase 10 splits
- licensed datasets downloaded
- Phase 11 baseline

## Updated in this version (latest decisions)
- Also evaluate the compare and trail similarity (same person same day vs different people).

## Architecture delta (what this phase changes in the system)
- Adds evaluators for the individual models.

## Features delivered
- Reproducible face and Re-ID metrics on public data and your split.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- CLI: `python eval/face.py`, `python eval/reid.py`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Result rows in MLflow and `TESTING.md`.

## Folder structure (files created or changed in this phase)
```text
eval/{face,reid,campus}.py  eval/common/{loaders,metrics}.py
```

## Task summary (each task ends with one commit)
1. eval/face.py: LFW verification accuracy and, if licensed, IJB-C TAR at FAR 1e-3 and 1e-4 for the ArcFace model in use.
   - Commit: `feat(eval): face evaluation`
2. eval/reid.py: Rank-1 and mAP on Market-1501 (and MSMT17 if available) using official splits and disjoint identities.
   - Commit: `feat(eval): reid evaluation`
3. Campus evaluation: evaluate both models on your own test split, and evaluate the trail and compare similarities (same person same day, across a clothing change, look-alikes); compare with public numbers.
   - Commit: `feat(eval): campus split and trail similarity evaluation`
4. If the gap is large, document or test the alternatives chosen in Phase 11 and record the decision.
   - Commit: `docs: model decision update`

## Detailed instructions (do these in order)
**Task 1: Face evaluation**
1. `eval/face.py` runs LFW (and IJB-C if licensed) with the active ArcFace artifact; write result rows. Commit.

**Task 2: Re-ID evaluation**
1. `eval/reid.py` runs Market-1501 and MSMT17 with official splits. Commit.

**Task 3: Campus evaluation**
1. Evaluate both models on your own test split and compare with public numbers. Commit.

**Task 4: Decision update**
1. If the gap is large, document or test the alternatives and record the decision. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `BaseEvaluator` subclasses `FaceEvaluator`, `ReidEvaluator`. Polymorphism: runner executes any evaluator.

## Database responsibility (which store and why)
No database. Results to MLflow and `TESTING.md`.

## Implementation notes
- Scripts take dataset paths and seeds as arguments, print a JSON result and also write a Markdown row for `TESTING.md`. Same command must reproduce the same numbers.
- Report model name, weights hash, preprocessing, hardware and date with each number.

## Data schema
Result row:
```json
{ "date": "2026-12-01", "model": "arcface-r50", "weightsSha256": "...", "dataset": "LFW", "metric": "accuracy", "value": 0.997, "hardware": "RTX 3060", "command": "python eval/face.py --lfw ..." }
```

## Types and contracts
```python
class EvalResult(BaseModel): date: str; model: str; weights_sha256: str; dataset: str; metric: str; value: float; hardware: str; command: str
```

## Server changes
None (scripts in `eval/`).

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy (dataset loaders and metrics pluggable), SRP, Registry (model under test).

## Acceptance criteria (all must be shown with real output)
- one command per script reproduces the numbers within the stated variance
- hardware, dataset and date recorded

## Rollback
not applicable

## Docs to update
TESTING (results), DECISIONS, PROGRESS, CHANGELOG

## Do NOT
report numbers that were not measured

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
