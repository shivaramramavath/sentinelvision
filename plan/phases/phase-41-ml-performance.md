# Phase 41: ML performance and capacity

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
Meet the latency budget and know how many cameras one machine handles.

## Ready when (definition of ready)
- Phases 36 and 40 done
- the target GPU machine

## Architecture delta (what this phase changes in the system)
- Adds performance work: stage budgets, dynamic batching, optional ONNX or TensorRT backends.

## Features delivered
- Capacity report, parity-checked exports, memory limits.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- None.

## Entities and data (Mongo, Redis, Pinecone, files)
- Files: exported models and benchmark CSVs.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/inference/perf/{batcher,onnx_export,parity_check,loadtest}.py  ml-service/src/inference/perf/backends/{torch,onnx,tensorrt}_backend.py
```

## Task summary (each task ends with one commit)
1. Profile each stage (decode, detect, track, gate, embed, query, fuse) with timers exported as metrics; set a per-stage latency budget that fits capture-to-alert p95 at most 5 s.
   - Commit: `perf(ml): stage profiling and budget`
2. Dynamic batching with a max wait of 20 ms, FP16 everywhere safe, and optional ONNX or TensorRT export for detector and embedders with accuracy parity checks.
   - Commit: `perf(ml): batching and export`
3. Memory tuning: GPU memory per worker, crop buffer limits, tracker eviction, no leaks over a 1-hour run.
   - Commit: `perf(ml): memory limits and leak check`
4. Load test with N real or replayed camera streams; record fps, consumer lag and capture-to-alert latency per N.
   - Commit: `perf(ml): load test`
5. Capacity document: cameras per GPU, recommended sampling rates, degrade-gracefully rules.
   - Commit: `docs: capacity guide`

## Detailed instructions (do these in order)
**Task 1: Profiling**
1. Wrap each stage with a timer that feeds the Prometheus histogram; run a real 10 minute replay and record p50 and p95 per stage. Set stage budgets that add up to the 5 second target. Commit.

**Task 2: Batching and export**
1. `DynamicBatcher` with max wait 20 ms and max batch 16; FP16 inference. Export the detector and embedders to ONNX and run a parity check on 1000 crops.
2. `EMBEDDER_BACKEND` config chooses torch or onnx or tensorrt through a factory. Commit.

**Task 3: Memory**
1. Cap crop buffers, tune tracker eviction and watch GPU memory for an hour with a leak check. Commit.

**Task 4: Load test**
1. Replay N real streams (N = 1, 2, 4, 8) and record fps, lag and capture-to-candidate latency. Commit.

**Task 5: Capacity guide**
1. Write cameras per GPU, sampling rate advice and degrade rules. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces: `IInferenceBackend`. Base classes: `BaseModelPredictor` (backends are subclasses). Extends: `TorchBackend`, `OnnxBackend`, `TensorRtBackend`.
- Injected: backend via factory. Polymorphism: embedders call the interface only. Inheritance: all backends share loading and timing; LSP verified by the parity test.

## Database responsibility (which store and why)
No database. Reads Redis and Kafka metrics.

## Implementation notes
- Measure first: export per-stage histograms (Phase 09) and use the same load test before and after each optimisation; keep a table of changes and effects in `PERFORMANCE.md`.
- ONNX or TensorRT only if parity holds: compare embeddings (cosine) between PyTorch and exported on 1000 real crops; require mean cosine above 0.999.

## Data schema
None.

## Types and contracts
```python
class StageBudget(BaseModel): stage: str; p50_ms: float; p95_ms: float
class CapacityReport(BaseModel): cameras: int; fps_per_camera: float; gpu: str; p95_capture_to_candidate_ms: float; gpu_mem_gb: float
class DynamicBatcher:
    def submit(self, item) -> Future: ...
```

## Server changes
- `app/perf/{batcher,onnx_export,parity_check,loadtest}.py`, config switches `EMBEDDER_BACKEND=torch|onnx|trt`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Strategy (backend selection per embedder), Adapter (runtime wrappers), OCP (new backend), LSP (parity test enforces substitutability).

## Acceptance criteria (all must be shown with real output)
- p95 capture-to-candidate within the budget at the documented camera count
- memory flat over an hour
- accuracy parity of exported models verified on the validation set

## Rollback
revert to the PyTorch FP16 path through config

## Docs to update
PERFORMANCE, TESTING, RUNBOOK, ARCHITECTURE, DECISIONS, PROGRESS, CHANGELOG

## Do NOT
change model weights

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
