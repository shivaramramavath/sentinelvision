# Phase 38b: Re-ID training pipeline

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A reproducible training and evaluation pipeline for the Re-ID model, built on shared abstract base classes, that produces a versioned, hashed artifact.

## Ready when (definition of ready)
- Phases 10, 11, 11b done
- Market-1501 and MSMT17 downloaded with licences checked
- a GPU machine. BLOCKED until the datasets and the frozen own-data splits exist.

## Updated in this version (latest decisions)
- Trainers, pipelines and failure handling follow the new ml-service structure; training runs as a queued job.

## Architecture delta (what this phase changes in the system)
- Adds the training subsystem built on the Python base classes (trainer, evaluator, pipeline).

## Features delivered
- Re-ID training and evaluation with MLflow logging, cross-domain protocol, hashed artifact export.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- CLI: `python -m app.reid.train --config ...`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Files: datasets, checkpoints, artifact folder. MLflow runs.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/training/reid/{datasets,samplers,augment,trainer,evaluator,export,training_pipeline}.py  ml-service/configs/reid_osnet.yaml
ml-service/src/core/{base_trainer,base_evaluator,base_preprocessor,base_pipeline}.py (completed)
```

## Task summary (each task ends with one commit)
1. Create the base classes BaseModelTrainer, BasePreprocessor, BaseEvaluator and BasePipeline (abstract methods only where subclasses must differ; shared logging, seeding, checkpointing and tracker calls live in the base).
   - Commit: `feat(ml): base training classes`
2. Implement dataset loaders for Market-1501, MSMT17 and the own set (identities from the frozen manifest), a PK sampler (P identities by K images), and the augmentation pipeline (random crop, flip, colour jitter, blur, random erasing).
   - Commit: `feat(ml): reid datasets and augmentation`
3. Implement ReidTrainer extending BaseModelTrainer: OSNet backbone, identity loss with label smoothing plus batch-hard triplet loss, Adam with cosine schedule, mixed precision, checkpoints, tracker logging.
   - Commit: `feat(ml): reid trainer`
4. Implement ReidEvaluator extending BaseEvaluator: CMC and mAP with the standard same-camera exclusion rule, run on public validation data and on your own validation split.
   - Commit: `feat(ml): reid evaluator`
5. Run the cross-domain protocol: train on public data, evaluate on your split, then an optional light fine-tune on your own training identities with a low learning rate and early stopping, and compare. Choose the checkpoint on validation only.
   - Commit: `feat(ml): cross-domain protocol`
6. Export the chosen checkpoint as an artifact (weights, config, metrics, dataset hash, ONNX export with parity check) with status pending in the registry.
   - Commit: `feat(ml): reid artifact export`

## Detailed instructions (do these in order)
**Task 1: Base classes**
1. Write `BaseModelTrainer.fit()` as a template: `set_seed`, `setup`, loop (`train_epoch`, `validate`, tracker log, checkpoint), `finalize`. Make `build_model`, `train_epoch`, `validate` abstract.
2. Write `BaseEvaluator`, `BasePreprocessor` and `BasePipeline` with minimal shared behaviour. Test with a tiny dummy trainer. Commit.

**Task 2: Datasets and augmentation**
1. Implement `Market1501Dataset`, `Msmt17Dataset`, `CampusDataset` (from the frozen manifest) behind `IReidDataset`. Implement `PKSampler`.
2. Compose augmentations: random resized crop, horizontal flip, colour jitter, Gaussian blur, random erasing. Commit.

**Task 3: Trainer**
1. `ReidTrainer(BaseModelTrainer)`: load pretrained OSNet via torchreid, add a classification head for ID loss, use label smoothing, add batch-hard triplet loss with margin 0.3, Adam lr 3.5e-4 with warmup and cosine decay, AMP.
2. Log params, loss and learning rate each epoch through the tracker. Commit.

**Task 4: Evaluator**
1. `ReidEvaluator` extracts normalised embeddings for query and gallery, computes the distance matrix, applies the same-camera and junk exclusion rules, returns Rank-1, Rank-5 and mAP. Commit.

**Task 5: Protocol**
1. Train on Market plus MSMT; evaluate public validation and your validation split; record the gap. Optionally fine-tune on own training identities with lr 1e-5, early stopping on your validation.
2. Select the checkpoint by validation only. Commit.

**Task 6: Export**
1. Write the artifact folder, ONNX export, parity check (mean cosine above 0.999 on 1000 crops) and the manifest; register as `pending`. Commit and report.

**Structure update**
1. Trainers live in `ml-service/src/training/trainers`, pipelines in `training/pipelines` (`TrainingPipeline` receives data loader, preprocessor, feature engineer, trainer, evaluator, registry and tracker by injection), datasets and samplers under `training/`, and the model definition under `models/deep_learning/reid`.
2. A failed gate raises `ModelEvaluationFailed`, records a gate report and registers nothing. Training runs in a worker process or queued job, never in the HTTP event loop.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces/ABCs: `BaseModelTrainer`, `BaseEvaluator`, `BasePreprocessor`, `BasePipeline`, `IReidDataset`. Extends: `ReidTrainer(BaseModelTrainer)`, `ReidEvaluator(BaseEvaluator)`, `TrainingPipeline(BasePipeline)`.
- Abstract: `build_model`, `train_epoch`, `validate`, `evaluate`. Overridden: all of them in the Re-ID classes. Injected: tracker, dataset registry, config.
- Polymorphism: a different task (face fine-tuning) can reuse the pipeline with another trainer. Inheritance: all trainers share the same fixed skeleton; composition for tracker and datasets.

## Database responsibility (which store and why)
No application database. Datasets are files (manifest), runs in MLflow, artifacts in the registry store.

## Implementation notes
- `BaseModelTrainer.fit()` is a Template Method: `setup()`, loop of `train_epoch()` and `validate()`, `save_checkpoint()`, `finalize()`. Subclasses override only the model-specific steps.
- Use identity-disjoint splits; never mix identities across train, validation, calibration and test.
- Record the seed and the PK sampler settings; set `torch.backends.cudnn.deterministic` where practical and state residual non-determinism.

## Data schema
Checkpoint and artifact folder:
```text
artifacts/reid/{version}/weights.pt  weights.onnx  config.yaml  metrics.json  manifest.json
```

## Types and contracts
```python
class BaseModelTrainer(ABC):
    def __init__(self, tracker: IExperimentTracker, config: TrainConfig) -> None: ...
    def fit(self) -> TrainResult: ...                       # template method
    @abstractmethod
    def build_model(self) -> nn.Module: ...
    @abstractmethod
    def train_epoch(self, epoch: int) -> dict[str, float]: ...
    @abstractmethod
    def validate(self, epoch: int) -> dict[str, float]: ...
class BaseEvaluator(ABC):
    @abstractmethod
    def evaluate(self, model: nn.Module, split: str) -> dict[str, float]: ...
class TrainConfig(BaseModel): backbone: str; epochs: int; lr: float; batch_p: int; batch_k: int; label_smoothing: float; margin: float; seed: int
```

## Server changes
`app/core/{base_trainer,base_preprocessor,base_evaluator,base_pipeline}.py`, `app/reid/{datasets,samplers,augment,trainer,evaluator,export}.py`, CLI `python -m app.reid.train --config configs/reid_osnet.yaml`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Template Method (`fit`), Strategy (loss and sampler pluggable), Factory (dataset loader by name), Adapter (tracker), LSP (every trainer honours the base contract), inheritance is appropriate here because trainers share a fixed algorithm skeleton.

## Acceptance criteria (all must be shown with real output)
- a training run is reproducible from one command and seed
- Rank-1 and mAP are logged per epoch
- the own-split result is recorded next to the public result with the gap stated
- the artifact is hashed and marked pending

## Rollback
delete the pending artifact; the active model is unchanged

## Docs to update
ARCHITECTURE (ML), DECISIONS (training choices), CODEMAP, TESTING (metrics), ENVIRONMENT (GPU), PROGRESS, CHANGELOG

## Do NOT
report numbers that were not measured, or tune on the test split

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
