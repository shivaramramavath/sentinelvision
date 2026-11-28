# Phase 51d: Continuous training with gates

**Part 8: Speed and UX quality** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Retrain calibration, fusion and (when enough data exists) the Re-ID model on a schedule, producing pending artifacts that pass strict gates.

## Ready when (definition of ready)
- Phases 38b, 39, 39b, 51b and 51c done
- a GPU that does not serve live inference during training

## New phase in this version
- This phase was added to implement the latest decisions (multi-day route, automated verification, stored sighting images, self-learning).

## Architecture delta (what this phase changes in the system)
- Adds scheduled training with gates and a GPU lease.

## Features delivered
- Weekly fusion and calibration retraining, conditional Re-ID fine-tuning, gate reports, pending artifacts.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /admin/training/runs`. ML: CLI jobs.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `training_runs`. MLflow runs. Redis `lock:gpu:training`.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/workers/training/{scheduler,fusion_job,reid_job,gates,gpu_lease}.py
backend/modules/jobs/impl/training-scheduler.job.ts  frontend/src/features/admin/components/training-runs.tsx
```

## Task summary (each task ends with one commit)
1. Implement the TrainingScheduler job: weekly fusion and calibration, Re-ID only when minimum identities and label counts are reached or drift persists, otherwise skip with a recorded reason.
   - Commit: `feat(training): scheduler and triggers`
2. Retrain fusion and calibration with FusionTrainer on the new dataset plus replayed original training data, logging everything to MLflow.
   - Commit: `feat(training): fusion and calibration retraining`
3. Fine-tune the Re-ID model with a low learning rate, replay of the original training data and early stopping, using a GPU lease (Redis lock, off-hours or a second GPU) so live inference is never starved.
   - Commit: `feat(training): reid fine tuning with replay`
4. Implement the gates: not worse on the frozen test set, better on a recent time-split holdout, ECE within limit, no per-camera regression; write a gate report.
   - Commit: `feat(training): evaluation gates`
5. Register the result as a pending artifact with its report and notify admins; never activate here.
   - Commit: `feat(training): pending artifacts and notifications`
6. Tests: too few labels means skip, a failed gate blocks registration, replay prevents regression on real held-out data.
   - Commit: `test(training): scheduler and gate tests`

## Detailed instructions (do these in order)
**Task 1: Scheduler**
1. `TrainingScheduler` job (weekly, Redis lock) checks counts: new gold labels since the last run, distinct cases, days since training, drift flag.
2. Decide `fusion`, `reid` or skip; store a `TrainingRun` with the reason. Commit.

**Task 2: Fusion retraining**
1. Build the dataset through the API export, train with `FusionTrainer`, refit the calibrator, log to MLflow. Replay the original calibration data. Commit.

**Task 3: Re-ID fine-tuning**
1. Acquire `lock:gpu:training`; start `ReidTrainer` with lr 1e-5 to 3e-5, replay mixing ratio from config, early stopping on validation.
2. Pause when live pipeline latency exceeds budget (read from Prometheus or Redis metric). Commit.

**Task 4: Gates**
1. `GateRunner` evaluates the candidate and the active model on the frozen test set, the recent time-split holdout and per camera; compute ECE; write `GateReport`. Commit.

**Task 5: Pending artifacts**
1. If all gates pass register a pending artifact with the report; otherwise record the failure and register nothing. Notify admins through alerts. Commit.

**Task 6: Tests**
1. Cover skip on low counts, gate failure, and a replay regression test using real held-out data. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IGate`, `ITrainingTrigger`. Base classes: `BaseModelTrainer`, `BaseEvaluator`, `BaseScheduledJob` (API side). Extends: `FusionRetrainer`, `ReidFineTuner`.
- Injected: tracker, registry, GPU lease. Polymorphism: gates are interchangeable.
- Inheritance: trainers share the fit template.

## Database responsibility (which store and why)
MongoDB: training runs. MLflow and artifact store: runs and artifacts. Redis: GPU lease and locks.

## Implementation notes
- Replay: every fine-tune mixes the original training data (public and own train split) with the new labels so earlier behaviour is not forgotten.
- GPU lease: `lock:gpu:training` with a heartbeat; the live pipeline never waits on it, and training pauses if live latency exceeds budget.
- Minimum thresholds are settings: identities, pairs, days since last training.

## Data schema
`TrainingRun` (Mongo): `{ type, datasetVersion, status, mlflowRunId, gateReport, createdAt }`. Artifacts as in phase 39b.

## Types and contracts
```python
class TrainingTrigger(BaseModel): kind: Literal["schedule","drift","manual"]; model: Literal["fusion","reid"]
class GateReport(BaseModel): frozen_test_ok: bool; holdout_improved: bool; ece_ok: bool; per_camera_ok: bool; details: dict
class IGate(Protocol):
    def check(self, candidate: LoadedModel, active: LoadedModel) -> GateReport
```

## Server changes
ML: `app/training/{scheduler,fusion_job,reid_job,gates,gpu_lease}.py` (jobs extend `BaseModelTrainer` subclasses from phases 38b and 39); API: `jobs/impl/training-scheduler.job.ts`, `GET /admin/training/runs`.

## Client changes
Runs table on the Models page (status, reason skipped, gate report link).

## UI specification
Run rows show "Skipped: not enough labels" or "Pending approval" chips and a link to the gate report.

## SOLID and design patterns
- Template Method (trainers), Strategy (gates, triggers), Command (jobs), SRP.

## Acceptance criteria (all must be shown with real output)
- a scheduled run with enough labels produces a pending artifact and a gate report
- with too few labels it skips and says why
- a model that regresses on the frozen test set is rejected
- live inference latency is unaffected during training

## Rollback
disable the scheduler setting; no artifact is activated by this phase

## Docs to update
ARCHITECTURE, DATA_FLOW (ML lifecycle), EVENTS, RUNBOOK, TESTING, DECISIONS, CODEMAP, FEATURES, PROGRESS, CHANGELOG

## Do NOT
update weights in production, or let training compete with live inference

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
