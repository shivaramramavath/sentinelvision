# Phase 39: Fusion training and calibration

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A trained, calibrated model turns the scores into a real probability. No guessed default weights.

## Ready when (definition of ready)
- Phases 10, 37, 38 done
- frozen train and calibration splits with disjoint identities

## Updated in this version (latest decisions)
- Operating points are chosen for a target precision with a confidence lower bound; the artifact stores `precisionLowerBound`, `autoThreshold` and `faceOnlyStrict`.

## Architecture delta (what this phase changes in the system)
- Adds fusion training, calibration and artifacts; the service refuses to emit without an active artifact.

## Features delivered
- Logistic and GBT fusion, isotonic or Platt calibration, ECE reports.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- ML: `POST /fuse`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Artifact folder `fusion/{version}/`. Mongo `model_versions` (pending).

## Folder structure (files created or changed in this phase)
```text
ml-service/src/models/classical/fusion/{features,fusion_model,logistic,gbt,calibrator,isotonic,platt,fusion_trainer,artifact_loader}.py  ml-service/scripts/train_fusion.py
```

## Task summary (each task ends with one commit)
1. Dataset builder creating labelled (track, case) pairs with the full feature vector [masked face score, Re-ID score, temporal, camera, quality features, face-present mask].
   - Commit: `feat(ml): fusion dataset builder`
2. FusionModel interface (Strategy) with LogisticFusion and GbtFusion; training script train_fusion.py with fixed seeds.
   - Commit: `feat(ml): fusion models and training`
3. Calibration and operating points: fit isotonic or Platt calibration; compute ECE and Brier; choose the alert, auto-verify and face-only-strict thresholds on the calibration split so precision meets the target with a Clopper-Pearson lower bound; save them in meta.json.
   - Commit: `feat(ml): calibration and precision constrained thresholds`
4. Versioned artifact format (weights, calibrator, feature order, dataset manifest hash, metrics) loaded through the registry; the service refuses to emit candidates without an active artifact and says why.
   - Commit: `feat(ml): fusion artifact and refusal rule`
5. Report comparing logistic and GBT (precision, recall, FMR at 1% and 0.1%, ECE) recorded in TESTING.
   - Commit: `docs: fusion report`

## Detailed instructions (do these in order)
**Task 1: Dataset builder**
1. For each annotated track and each active case build positive and negative pairs; add hard negatives (similar clothing) and random negatives; compute the feature vector using the real pipeline stages offline. Commit.

**Task 2: Models and training**
1. `FusionModel` ABC with `fit` and `predict_proba`; `LogisticFusion` and `GbtFusion` extend it.
2. `FusionTrainer(BaseModelTrainer)` trains on the train split with fixed seeds and class weights. Commit.

**Task 3: Calibration**
1. `Calibrator` ABC; `IsotonicCalibrator` and `PlattCalibrator`; choose isotonic when the calibration set has over 1000 samples, else Platt.
2. Compute ECE (15 bins) and Brier score; save the reliability diagram. Commit.

**Task 4: Artifact and refusal**
1. Save `model`, `calibrator`, `meta.json`; loader checks feature order. If no active artifact exists, `/fuse` returns `FUSION_NOT_READY` and the pipeline emits nothing. Commit.

**Task 5: Report**
1. Write the comparison table into TESTING.md with the measured values. Commit and report.

**Structure update**
Fusion models live in `ml-service/src/models/classical/fusion` (extending `BaseMLModel`), trainers in `training/trainers/fusion_trainer.py`, calibration in `training/strategies`.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces/ABCs: `FusionModel`, `Calibrator`, `BaseModelTrainer`, `BaseEvaluator`. Extends: `LogisticFusion`, `GbtFusion`; `IsotonicCalibrator`, `PlattCalibrator`; `FusionTrainer`, `FusionEvaluator`.
- Abstract: `fit`, `predict_proba`, `transform`. Overridden: all in subclasses. Injected: calibrator into the model wrapper, tracker into the trainer.
- Polymorphism: the fuse stage uses `FusionModel` without knowing the type. Inheritance: models share the same contract and feature validation.

## Database responsibility (which store and why)
Artifacts in the registry store; metrics in MLflow; `ModelVersion` row in Mongo (pending). No Pinecone.

## Implementation notes
- Train only on the train split; calibrate only on the calibration split; report on validation; touch the test split only in Phase 59.
- Features are fixed order: `[mf*S_face, S_reid, S_temporal, S_camera, q_face, q_body, mf]`. Persist the order in the artifact and assert it on load.
- Artifact is immutable; activating a new artifact is an admin action (Phase 53).

## Data schema
Artifact folder:
```text
fusion/{version}/model.joblib  calibrator.joblib  meta.json  report.md
meta.json: { "version": "2026-11-20-a", "features": ["mf_face","reid","temporal","camera","q_face","q_body","mf"], "dataset_manifest_sha256": "...", "ece": 0.031, "created_at": "..." }
```
Mongo (API) `model_versions`: `{ name: 'fusion', version, status: 'pending'|'active'|'retired', metrics, createdAt }`.

`meta.json` gains: `precisionLowerBound`, `targetPrecision`, `autoThreshold`, `faceOnlyStrict`, `coverageAtAuto`, `calibrationN`.

## Types and contracts
```python
class FusionFeatures(BaseModel): mf_face: float; reid: float; temporal: float; camera: float; q_face: float; q_body: float; mf: int
class FusionModel(Protocol):
    def predict_proba(self, x: np.ndarray) -> np.ndarray
class Calibrator(Protocol):
    def transform(self, p: np.ndarray) -> np.ndarray
class FusionArtifact(BaseModel): version: str; features: list[str]; ece: float
```

## Server changes
- ML: `app/fusion/{features,logistic,gbt,calibration,artifact_loader}.py`, `scripts/train_fusion.py`, router `POST /fuse` and `GET /models` (shows active artifact).
- API: minimal `ModelVersion` entity and read endpoint now; admin actions in Phase 53.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy (`FusionModel`: logistic or GBT), Factory (`ArtifactLoader`), OCP (new model type without touching callers), LSP, Registry.

## Acceptance criteria (all must be shown with real output)
- training is reproducible from one command and seed
- ECE and reliability results recorded
- without an artifact no candidate is emitted
- calibration data never overlaps test identities
- meta.json contains measured precision lower bound and coverage
- if the target cannot be met the artifact says so and the readiness gate stays closed

## Rollback
deactivate the artifact; matching stops emitting

## Docs to update
DECISIONS (calibration policy), DATA_MODEL (artifact), TESTING (metrics), CODEMAP, ARCHITECTURE, FEATURES, PROGRESS, CHANGELOG

## Do NOT
tune thresholds on the test set

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
