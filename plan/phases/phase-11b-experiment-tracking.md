# Phase 11b: Experiment tracking and dataset versioning

**Part 2: ML groundwork** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Every training and evaluation run is recorded with its parameters, metrics, artifacts and the exact dataset version, so any result can be reproduced.

## Ready when (definition of ready)
- Phases 10 and 11 done
- Docker available

## Architecture delta (what this phase changes in the system)
- Adds MLflow as an ML tooling store with tracker adapter and dataset registry.

## Features delivered
- Every run logged with params, metrics, artifacts, dataset hash, git sha, seed.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- MLflow UI (internal only).

## Entities and data (Mongo, Redis, Pinecone, files)
- MLflow experiments and runs (SQLite file store), artifact volume.

## Folder structure (files created or changed in this phase)
```text
infra/docker-compose.yml (mlflow service)
ml-service/src/infrastructure/tracking/{tracker.py,mlflow_tracker.py,dataset_registry.py,manifest.py}
```

## Task summary (each task ends with one commit)
1. Add MLflow to docker compose (tracking server, SQLite file store and a local artifact volume for development; internal network only) and document that it is a tooling store, not application data.
   - Commit: `chore(infra): add mlflow`
2. Create the IExperimentTracker interface and MlflowTracker adapter in the ML app (start_run, log_params, log_metrics, log_artifact, set_tags) with tags for git commit, dataset manifest hash, seed and hardware.
   - Commit: `feat(ml): experiment tracker adapter`
3. Create DatasetRegistry and DatasetManifest classes that verify file hashes and record the dataset version in every run (DVC or hashed manifests).
   - Commit: `feat(ml): dataset registry and manifests`
4. Define the run naming and tagging convention (task/model/dataset/date) in docs and enforce it in the tracker adapter.
   - Commit: `docs: run conventions`
5. Move the Phase 11 spike scripts onto the tracker so their results are logged.
   - Commit: `refactor(research): log spike runs to mlflow`
6. Restrict access (no public port), add a backup of the tracking store to the backup plan.
   - Commit: `chore(infra): restrict mlflow access`

## Detailed instructions (do these in order)
**Task 1: MLflow service**
1. Add an `mlflow` service to compose with a SQLite backend store file and an artifact volume, no published port beyond the internal network (use `expose`).
2. Verify the UI through an SSH tunnel or a temporary local port. Commit.

**Task 2: Tracker adapter**
1. Implement `IExperimentTracker` and `MlflowTracker`; `start_run` sets tags (git sha from `git rev-parse HEAD`, seed, GPU name).
2. Unit test with the real local server. Commit.

**Task 3: Dataset registry**
1. `DatasetManifest.load(path)` verifies every file hash and exposes `sha256`. `DatasetRegistry.register(manifest)` stores the version as run tags.
2. Test a modified file fails verification. Commit.

**Task 4: Conventions**
1. Write run naming `task/model/dataset/YYYYMMDD-n` and required tags; the tracker adapter rejects runs missing them. Commit.

**Task 5: Move spike scripts**
1. Update `research/` scripts to log params and metrics through the tracker and re-run once to confirm. Commit.

**Task 6: Restrict and back up**
1. Confirm no public port; add the tracking store and artifacts to the backup plan. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IExperimentTracker`. Base classes: none (the tracker is injected into `BaseModelTrainer` in Phase 38b). Implements: `MlflowTracker`. Injected: tracker into trainers and evaluators. Polymorphism: a null tracker for unit tests is allowed; a production run must use a real one.

## Database responsibility (which store and why)
MLflow tracking store (SQLite file) as a tooling store, with artifacts on disk or object storage. It holds experiments only, never application data, which is why it does not break the single application database rule.

## Implementation notes
- MLflow tracking store is a tooling database. It does not hold application data, so it does not violate the one-database rule; document it as such.
- Tag every run with `dataset_manifest_sha256`, `git_sha`, `seed`, `gpu`.

## Data schema
Run tags: `task`, `model`, `dataset`, `dataset_manifest_sha256`, `git_sha`, `seed`, `hardware`.

## Types and contracts
```python
class IExperimentTracker(Protocol):
    def start_run(self, name: str, tags: dict[str, str]) -> str: ...
    def log_params(self, params: dict[str, Any]) -> None: ...
    def log_metrics(self, metrics: dict[str, float], step: int | None = None) -> None: ...
    def log_artifact(self, path: Path) -> None: ...
    def end_run(self, status: Literal["FINISHED", "FAILED"]) -> None: ...
class DatasetManifest(BaseModel): version: int; files: list[ManifestFile]; sha256: str
```

## Server changes
`app/tracking/{tracker.py,mlflow_tracker.py,dataset_registry.py,manifest.py}`, compose service `mlflow`.

## Client changes
None.

## UI specification
None (MLflow UI is for the team only).

## SOLID and design patterns
- Adapter (MlflowTracker), Strategy (a different tracker can replace it), SRP, DIP.

## Acceptance criteria (all must be shown with real output)
- a run shows parameters, metrics, artifact and dataset hash in the MLflow UI
- re-running with the same seed and dataset gives the same metrics within a stated tolerance
- changing the dataset manifest changes the recorded hash

## Rollback
remove the compose service; scripts fall back to local JSON logging

## Docs to update
ARCHITECTURE (ML tooling), DECISIONS (why MLflow and why a separate tooling store), ENVIRONMENT, RUNBOOK, TESTING, PROGRESS, CHANGELOG

## Do NOT
expose MLflow to the internet or store application user data in it

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
