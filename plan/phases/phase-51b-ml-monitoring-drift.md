# Phase 51b: ML monitoring and drift detection

**Part 8: Speed and UX quality** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Know whether predictions are healthy in production and when the model needs recalibration or retraining.

## Ready when (definition of ready)
- Phases 09, 40, 45 and 51 done
- reviewer decisions accumulating

## Updated in this version (latest decisions)
- The reviewer override rate of auto-verified sightings is a first-class metric and feeds the automatic pause in phase 42c.

## Architecture delta (what this phase changes in the system)
- Adds ML monitoring and drift detection.

## Features delivered
- Per-version prediction metrics, PSI and KS drift alerts, reviewer precision, retraining trigger.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- API: `GET /admin/models/metrics`. Web: Monitoring tab on `/admin/models`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Mongo `model_metrics_daily`. Redis rolling windows.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/inference/monitoring/{metrics,drift,baseline}.py
backend/modules/models/jobs/model-metrics.job.ts
frontend/src/features/admin/components/{drift-chart,precision-chart,volume-chart}.tsx
```

## Task summary (each task ends with one commit)
1. Export prediction metrics per model version (volume, latency, error rate, band distribution, gate rejection rate) to Prometheus.
   - Commit: `feat(ml): prediction metrics`
2. Implement drift detection: store a baseline score distribution per camera and modality from the calibration period, compute PSI and a KS statistic on rolling windows, raise alerts above configured limits.
   - Commit: `feat(ml): drift detection`
3. A daily job stores a ModelMetricDaily document in Mongo (counts, band mix, reviewer precision, hard-negative rate).
   - Commit: `feat(jobs): daily model metrics`
4. Compute reviewer-based precision (confirmed over confirmed plus rejected) and state clearly that recall cannot be measured without ground truth.
   - Commit: `feat(ml): reviewer based metrics`
5. Retraining and safety rules: sustained drift or enough new labels creates a pending task needing admin approval; a high override rate of auto-verified sightings pauses auto-verification (phase 42c).
   - Commit: `feat(ml): retraining trigger and override rate signal`
6. Add a Monitoring tab to the admin Models page with charts of drift, precision and volume.
   - Commit: `feat(web): model monitoring charts`

## Detailed instructions (do these in order)
**Task 1: Prediction metrics**
1. Instrument the fuse and emit stages: counters by model version and band, histograms for latency, gate rejection counters. Commit.

**Task 2: Drift detection**
1. Build per-camera baselines from the calibration period; implement `PsiKsDriftDetector implements IDriftDetector`; evaluate rolling windows and alert above limits. Commit.

**Task 3: Daily metrics job**
1. `ModelMetricsJob extends BaseScheduledJob` aggregates counts and reviewer decisions into `ModelMetricDaily`. Commit.

**Task 4: Reviewer metrics**
1. Compute reviewer precision and hard-negative rate; show the bias note in the UI. Commit.

**Task 5: Retraining rule**
1. Create a pending recalibration task when drift persists for N days or enough new labels exist; admin approval required. Commit.

**Task 6: UI**
1. Add the Monitoring tab with dynamically loaded charts. Test with injected shift. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IDriftDetector`. Base classes: `BaseScheduledJob`, `BaseEvaluator` (for metric computation). Extends: `PsiKsDriftDetector`, `ModelMetricsJob`.
- Polymorphism: other detectors can replace PSI and KS.

## Database responsibility (which store and why)
MongoDB: daily metrics and tasks. Redis: rolling windows. Prometheus: live metrics.

## Frontend rendering and component boundaries
- Monitoring tab: server shell, client chart islands loaded dynamically; skeleton chart while loading; empty state when data is insufficient.

## Implementation notes
- PSI buckets: 10 quantile bins from the baseline; alert when PSI above 0.2 (starting value, tune on your data); KS p-value reported alongside.
- Reviewer precision is biased (only candidates that were flagged are reviewed); state this bias next to the number.

## Data schema
```ts
@Schema({ timestamps: true })
export class ModelMetricDaily { @Prop() date: string; @Prop() modelVersion: string; @Prop() cameraId?: string; @Prop() candidates: number; @Prop({ type: Object }) bandMix: Record<string, number>;
  @Prop() confirmed: number; @Prop() rejected: number; @Prop() psi?: number; @Prop() ks?: number }
// indexes: { date: 1, modelVersion: 1, cameraId: 1 } unique
```

## Types and contracts
```python
class DriftResult(BaseModel): camera_id: str; modality: str; psi: float; ks: float; window_hours: int; alert: bool
class IDriftDetector(Protocol):
    def evaluate(self, baseline: np.ndarray, window: np.ndarray) -> DriftResult
```

## Server changes
ML: `app/monitoring/{metrics,drift,baseline}.py`; API: `jobs/impl/model-metrics.job.ts`, `GET /admin/models/metrics`.

## Client changes
`frontend/src/features/admin/components/{drift-chart,precision-chart,volume-chart}.tsx` with Recharts, loaded dynamically.

## UI specification
Monitoring tab: three charts (drift per camera, reviewer precision over time, candidate volume), a camera selector, an alert list, each chart with a skeleton and an empty state "Not enough data yet".

## SOLID and design patterns
- Strategy (`IDriftDetector`: PSI now, others later), Observer (alerts), Template Method (daily job), SRP.

## Acceptance criteria (all must be shown with real output)
- an artificial shift injected into replayed footage triggers a drift alert
- daily metrics appear in Mongo
- the retraining trigger creates a pending task and never retrains automatically
- override rate is exported and pausing is triggered through the verification module

## Rollback
disable alerts through config

## Docs to update
ARCHITECTURE, DATA_MODEL, EVENTS, RUNBOOK, CODEMAP, FEATURES, TESTING, PROGRESS, CHANGELOG

## Do NOT
report recall or accuracy without labelled ground truth

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
