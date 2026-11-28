# Phase 11: Offline ML feasibility spike

**Part 2: ML groundwork** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Prove, before building infrastructure around them, that the chosen models work on your real footage and hardware.

## Ready when (definition of ready)
- Phase 10 data
- the target GPU or CPU machine
- pinned model weights downloaded

## Architecture delta (what this phase changes in the system)
- Offline ML feasibility harness outside the apps.

## Features delivered
- Gate pass-rate analysis, separability (AUC, EER), latency benchmarks, go/no-go decision.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None.

## Entities and data (Mongo, Redis, Pinecone, files)
- CSV and Markdown reports.

## Folder structure (files created or changed in this phase)
```text
research/{pipeline.py,gate_rates.py,separability.py,benchmark.py}
research/reports/spike-YYYYMMDD.md
docs/decisions/ml-feasibility.md
```

## Task summary (each task ends with one commit)
1. Scripts in research/ (not app code) run YOLO person detection, SCRFD face detection, ArcFace and OSNet embeddings over real clips.
   - Commit: `research: offline pipeline scripts`
2. Measure per camera how many person crops pass a draft gate (blur, size, pose, occlusion) and how often a usable face exists.
   - Commit: `research: gate pass rates`
3. On annotated pairs, plot same-person vs different-person similarity distributions for face and for Re-ID separately; report AUC and the equal-error point per camera pair.
   - Commit: `research: separability analysis`
4. Benchmark images per second and GPU memory by batch size in FP32 and FP16; note CPU fallback speed.
   - Commit: `research: latency benchmark`
5. Decision record: keep or change models, starting threshold ranges, hardware needs, estimated cameras per GPU. If Re-ID separability is weak, list alternatives (stronger Re-ID backbone, fine-tuning on your data).
   - Commit: `docs: ml feasibility decision`
6. Copy findings into DECISIONS and TESTING with date, hardware and dataset.
   - Commit: `docs: record feasibility results`

## Detailed instructions (do these in order)
**Task 1: Offline pipeline scripts**
1. In `research/`, create a virtual environment and a script that reads frames from a recorded clip at a fixed rate, runs YOLO person detection, SCRFD face detection and the embedders, and saves crops and embeddings to a scratch folder.
2. Keep this code out of `apps/`. Commit.

**Task 2: Gate pass rates**
1. Apply a draft gate (blur, size, pose, occlusion) to every crop and compute pass rates per camera and per scenario; list how often a track has at least one usable face.
2. Save a table `gate_rates.csv`. Commit.

**Task 3: Separability**
1. Using annotated pairs from the validation split compute cosine similarities for same-person and different-person crops for face and for Re-ID separately and per camera pair.
2. Report AUC, EER and histograms. Commit.

**Task 4: Benchmarks**
1. Measure images per second and GPU memory for batch sizes 1, 8, 16, 32 in FP32 and FP16; note CPU speed.
2. Save to `benchmarks.csv`. Commit.

**Task 5: Decision record**
1. Write `docs/decisions/ml-feasibility.md`: which models to keep, starting threshold ranges, Re-ID-first rule for cameras with low face rates, hardware needs and estimated cameras per GPU.
2. If separability is weak, list candidate alternatives and what test would choose between them.

**Task 6: Record**
1. Copy the findings to DECISIONS and TESTING and write the report. Include the commands to reproduce.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IEmbedder` (Protocol) so the harness can compare models. Base classes: none (research scripts). Polymorphism: swap embedders without changing the harness.

## Database responsibility (which store and why)
No database. Outputs are CSV and Markdown. Experiment logging moves to MLflow in Phase 11b.

## Implementation notes
- Keep research code in `research/` with its own requirements; it must not be imported by apps.
- Report AUC per camera pair and a histogram per modality; also report what fraction of tracks have at least one gate-passing face crop.
- Decide explicitly: if face usable rate is under about 20% on overhead cameras, plan Re-ID-first behaviour for those cameras.

## Data schema
Results file (CSV): `camera_a, camera_b, modality, auc, eer, same_mean, diff_mean, n_pairs`.

## Types and contracts
```python
class SpikeResult(BaseModel): camera_pair: tuple[str,str]; modality: Literal["face","reid"]; auc: float; eer: float; n_pairs: int
```

## Server changes
None (scripts). Output: `research/reports/spike-YYYYMMDD.md`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy: the embedder is a pluggable function so alternative models can be compared with the same harness.

## Acceptance criteria (all must be shown with real output)
- written go or no-go with numbers
- later gate thresholds trace back to this analysis
- results reproducible by one command

## Rollback
none, research only

## Docs to update
DECISIONS, TESTING, DATA_PLAN, PROGRESS, CHANGELOG

## Do NOT
build services, queues or UI

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
