# Phase 33: ML detection and quality gate service

**Part 6: ML pipeline** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
FastAPI detects people and faces in real images and decides whether each crop is good enough to embed.

## Ready when (definition of ready)
- Phases 06 and 11 done
- real sample images in tests/data
- the Phase 11 threshold ranges

## Architecture delta (what this phase changes in the system)
- ML gains detector adapters (extending `BaseModelPredictor`) and the quality gate chain.

## Features delivered
- Person and face detection, pose, gate predicates, quality score, gate report.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- ML: `POST /detect`, `POST /quality`.

## Entities and data (Mongo, Redis, Pinecone, files)
- Files: gate config YAML. No database.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/models/{yolo_person,scrfd_face,pose}.py
ml-service/src/inference/pipeline/gate/{chain,predicate,predicates_face,predicates_body,quality}.py  ml-service/config/gate.yaml
ml-service/src/api/routes/{detect,quality}.py  ml-service/scripts/gate_report.py
```

## Task summary (each task ends with one commit)
1. Add pinned torch, ultralytics, insightface with onnxruntime, opencv-python-headless; model adapters IPersonDetector (YoloPersonDetector, person class only), IFaceDetector (ScrfdFaceDetector returning box, landmarks, score, yaw, pitch, roll) and IPoseEstimator, registered lazily in ModelRegistry; weights live in MODEL_DIR, never in git.
   - Commit: `feat(ml): detector adapters`
2. Gate framework as a Chain of Responsibility: GatePredicate.check returns {passed, reason, value}; GateChain runs every predicate and reports all failed reasons; thresholds come from config.
   - Commit: `feat(ml): gate chain framework`
3. Face predicates: Laplacian variance, minimum side 40 px (80 preferred), absolute yaw below 45 degrees, occlusion (mask, sunglasses, hand) with the method documented, detector score.
   - Commit: `feat(ml): face predicates`
4. Body predicates: height at least 96 px, keypoint completeness (head, torso, legs), blur, occlusion, person score at least 0.40; a documented 0-1 quality score.
   - Commit: `feat(ml): body predicates and quality score`
5. POST /detect and POST /quality (service token) plus scripts/gate_report.py printing pass and fail counts per predicate over a folder of real images.
   - Commit: `feat(ml): detect and quality endpoints`

## Detailed instructions (do these in order)
**Task 1: Detector adapters**
1. Add dependencies pinned; document CPU and CUDA installs. Implement `YoloPersonDetector`, `ScrfdFaceDetector`, `PoseEstimator` as subclasses of `BaseModelPredictor`.
2. Register them lazily in the registry; add `warmup()` for first-call latency. Commit.

**Task 2: Gate framework**
1. `GatePredicate(ABC)` with `check`. `GateChain` runs all and collects reasons; thresholds from YAML `GateConfig`. Commit.

**Task 3: Face predicates**
1. Implement blur (Laplacian variance), size, yaw, occlusion and score predicates as separate classes; document the occlusion method. Commit.

**Task 4: Body predicates and quality**
1. Implement body height, keypoint completeness, blur, occlusion and score; compute `quality` as a documented weighted combination. Commit.

**Task 5: Endpoints and report**
1. `POST /detect` and `POST /quality` accept multipart images; validate type and size; return Pydantic models.
2. `scripts/gate_report.py` prints pass and fail counts per predicate over a folder. Test with real sharp and blurred crops. Commit and report.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces/ABCs: `BaseModelPredictor` (abstract `load`, `predict`), `BasePreprocessor`, `GatePredicate`. Extends: detectors extend `BaseModelPredictor`; each predicate extends `GatePredicate`.
- Overridden: `predict`, `check`. Injected: config and registry. Polymorphism: the chain treats all predicates alike; detectors are swappable.
- Inheritance: predictors share lazy loading, device placement and timing; composition for the chain.

## Database responsibility (which store and why)
No database. Reads real images; Redis not required.

## Implementation notes
- Load models once per process through the registry; never inside request handlers. Use `torch.inference_mode()`.
- Gate thresholds come from `GateConfig` (YAML or env), with defaults taken from the Phase 11 report; do not hardcode in predicates.
- Return every failed reason so the tuning script can show which predicate rejects most crops.

## Data schema
Gate config (YAML):
```yaml
face: { min_side_px: 40, preferred_side_px: 80, max_abs_yaw_deg: 45, min_laplacian_var: 60.0, min_det_score: 0.6 }
body: { min_height_px: 96, min_person_score: 0.40, require_keypoints: [head, torso, legs], min_laplacian_var: 40.0 }
```

## Types and contracts
```python
class Box(BaseModel): x1: float; y1: float; x2: float; y2: float; score: float
class FaceDet(Box): landmarks: list[tuple[float,float]]; yaw: float; pitch: float; roll: float
class GateResult(BaseModel): passed: bool; reasons: list[str]; values: dict[str, float]; quality: float
class IPersonDetector(Protocol):
    def detect(self, image: np.ndarray) -> list[Box]: ...
class IFaceDetector(Protocol):
    def detect(self, image: np.ndarray) -> list[FaceDet]: ...
class GatePredicate(ABC):
    name: str
    @abstractmethod
    def check(self, crop: np.ndarray, meta: dict) -> tuple[bool, float | None]: ...
```

## Server changes
- `app/models/{yolo_person,scrfd_face,pose}.py`, `app/pipeline/gate/{chain,predicates_face,predicates_body,quality}.py`, `app/routers/{detect,quality}.py`, `scripts/gate_report.py`.
- Endpoints: `POST /detect` (multipart image), `POST /quality` (multipart crop, form field `kind=face|body`).

## Client changes
None.

## UI specification
None (a minimal HTML debug page is not needed; use the script report).

## SOLID and design patterns
- Chain of Responsibility (`GateChain`), Adapter (model wrappers behind Protocols), Registry, OCP (add a predicate by registering it), ISP (small detector protocols), DIP.

## Acceptance criteria (all must be shown with real output)
- each predicate unit tested on real sharp and blurred, tiny and large, frontal and profile crops
- /detect finds people in a real crowd image
- /quality returns reason blur for a blurred face
- inference time recorded with hardware

## Rollback
revert; the service falls back to health only

## Docs to update
API, ARCHITECTURE (gate), DATA_FLOW, CODEMAP, ENVIRONMENT (models), DECISIONS (thresholds are design-time), FEATURES, TESTING (timings), PROGRESS, CHANGELOG

## Do NOT
compute embeddings or use Pinecone

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
