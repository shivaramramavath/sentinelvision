# Phase 59: System and ablation evaluation

**Part 10: Evaluation and delivery** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Measure the whole system on real recordings, with honest statistics.

## Ready when (definition of ready)
- Phases 40, 41, 58 done
- the consented, annotated test set

## Updated in this version (latest decisions)
- Evaluate the auto-verification tier: precision with confidence lower bound, coverage (share automated), human workload, override rate and gap handling across days.

## Architecture delta (what this phase changes in the system)
- Adds system-level evaluation and ablations.

## Features delivered
- Configurations A-D, ablations, live metrics, scenario breakdown, statistics.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- CLI: `python eval/run_system.py`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Result CSVs.

## Folder structure (files created or changed in this phase)
```text
eval/{configs,run_system,ablation,tracking_metrics,stats}.py  eval/replay/replay_tool.py
```

## Task summary (each task ends with one commit)
1. Configurations A face only, B Re-ID only, C calibrated fusion, D full method on identical data (precision, recall, F1, Rank-1, mAP, FMR at 1% and 0.1%, ECE), plus the auto-verification tier: auto-accept precision with a Clopper-Pearson lower bound, coverage, human workload and override rate.
   - Commit: `feat(eval): configurations and auto-verification tier`
2. Ablations removing one component at a time: gate, per-camera normalisation, temporal, plausibility, clock correction, hard negatives, calibration, GBT vs logistic.
   - Commit: `feat(eval): ablations`
3. Tracking and live metrics: IDF1, MOTA, time-to-alert p50 and p95, false alerts per camera-hour at fixed recall, reviewer minutes per true candidate.
   - Commit: `feat(eval): tracking and live metrics`
4. Scenario breakdown: daylight, low light, partial occlusion, oblique or overhead, dense crowd, masks and headwear.
   - Commit: `feat(eval): scenario breakdown`
5. Statistics: five seeds, mean and SD, 95% bootstrap CIs, Clopper-Pearson for rates, McNemar with Holm-Bonferroni.
   - Commit: `feat(eval): statistics`

## Detailed instructions (do these in order)
**Task 1: Configurations**
1. Run A, B, C, D on identical test data with thresholds chosen on calibration only. Commit.

**Task 2: Ablations**
1. Remove one component per run. Commit.

**Task 3: Live metrics**
1. Replay recordings at real time to measure time-to-alert, false alerts per camera-hour, reviewer minutes. Commit.

**Task 4: Scenarios**
1. Break results down by scenario. Commit.

**Task 5: Statistics**
1. Bootstrap, Clopper-Pearson, McNemar with Holm-Bonferroni; five seeds. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `BaseEvaluator`, `BasePipeline` (configurable stages). Polymorphism: configurations differ only by stage switches.

## Database responsibility (which store and why)
No database. MLflow and CSV.

## Implementation notes
- Identical test data for every configuration; thresholds chosen on calibration only. Ablations remove exactly one component.
- Statistics: bootstrap CIs (1000 resamples) over identities, Clopper-Pearson for rates, McNemar with Holm-Bonferroni for paired comparisons.

## Data schema
Results tables as CSV: `config, metric, mean, sd, ci_low, ci_high, n`.

## Types and contracts
```python
class Config(BaseModel): name: Literal["A_face","B_reid","C_fusion","D_full"]; use_gate: bool; use_norm: bool; use_temporal: bool; use_plausibility: bool; use_clock: bool; use_hardneg: bool; model: Literal["logistic","gbt"]
```

## Server changes
- `eval/{configs,run_system,ablation,tracking_metrics,stats}.py`, a replay tool that feeds recorded footage through the real pipeline at real time.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy (config switches), Pipeline (same pipeline with toggled stages), OCP.

## Acceptance criteria (all must be shown with real output)
- every table cell in TESTING.md is a measured value with date, dataset, hardware and command
- failed hypotheses are reported, not hidden
- results reproduce from a clean checkout
- the auto-verification precision lower bound, coverage and workload are reported and compared with the target

## Rollback
not applicable

## Docs to update
TESTING, PERFORMANCE, DECISIONS, PROGRESS, CHANGELOG

## Do NOT
tune on the test set

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
