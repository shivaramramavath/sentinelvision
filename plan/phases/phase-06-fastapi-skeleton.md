# Phase 06: FastAPI skeleton

**Part 1: Foundation** | Follow `00-GLOBAL-RULES.md` and `01-CONVENTIONS.md`

## Goal
A structured ML service with settings, logging, auth, a model registry and a pipeline-stage contract. No models yet.

## Ready when (definition of ready)
- Phases 01 and 02 done

## Updated in this version (latest decisions)
- ml-service uses the layered structure with BaseMLModel and base trainer, predictor, loader, evaluator and preprocessor.

## Architecture delta (what this phase changes in the system)
- Adds the ML service skeleton: settings, auth between services, model registry (in-process), pipeline contract and the Python abstract base classes.

## Features delivered
- ML health and readiness, service token auth, lazy model registry, stage runner with timings.

## Routes and events (API, web, ML, sockets, Kafka, queues)
- ML: `GET /health`, `GET /ready`, `GET /models`.

## Entities and data (Mongo, Redis, Pinecone, files)
- None.

## Folder structure (files created or changed in this phase)
```text
ml-service/src/{main.py,app.py,config/{settings,model_config}.py}
ml-service/src/core/{interfaces/{model,trainer,predictor}.py,exceptions/,types/}
ml-service/src/models/base/{base_model,base_trainer,base_predictor,base_model_loader,base_evaluator,base_preprocessor}.py  models/registry/{model_registry,model_factory}.py
ml-service/src/{training,loading,prediction}/...  ml-service/src/api/{routes/{health,models}.py,dependencies/,middleware/}
ml-service/src/inference/pipeline/{stage,runner,context}.py  ml-service/src/infrastructure/{storage,logging,kafka,redis,pinecone,tracking}/
ml-service/{datasets,artifacts,configs}/  ml-service/tests/{unit,integration,api}  ml-service/pyproject.toml  ml-service/Dockerfile
```

## Task summary (each task ends with one commit)
1. Layout. app/core, routers, services, pipeline, pipeline/gate, models, fusion, registry, workers, tests; each package has a docstring (role and pattern).
   - Commit: `chore(ml): project layout`
2. pydantic-settings for KAFKA_BROKERS, REDIS_URL, PINECONE_*, API_BASE_URL, ML_SERVICE_TOKEN, MODEL_DIR, MODEL_VERSION, DEVICE, FP16, BATCH_SIZE, BATCH_MAX_WAIT_MS; JSON logging with request id; error responses matching the API envelope.
   - Commit: `feat(ml): settings logging errors`
3. Lifespan, /health and /ready (Redis, Kafka metadata, Pinecone describe_index).
   - Commit: `feat(ml): lifespan and health`
4. Service-token dependency with constant-time compare on all non-health routes.
   - Commit: `feat(ml): service token auth`
5. ModelRegistry (register, lazy get, version info) and GET /models.
   - Commit: `feat(ml): model registry`
6. Stage and PipelineContext, PipelineRunner with per-stage timing (Pipeline pattern).
   - Commit: `feat(ml): pipeline contract`

## Detailed instructions (do these in order)
**Task 1: Layout**
1. Create the packages `core`, `routers`, `services`, `pipeline`, `pipeline/gate`, `models`, `fusion`, `registry`, `workers`, `tracking`, `monitoring`; each with a docstring stating its role and pattern.

**Task 2: Settings, logging, errors**
1. `Settings(BaseSettings)` with the fields in the schema, loaded once via a cached `get_settings()` dependency.
2. JSON logging with a request id from the `x-request-id` header; an exception handler returning `{data:null, error:{code,message,details}, meta:{requestId}}`.
3. Test invalid settings fail at startup. Commit.

**Task 3: Lifespan and health**
1. Use FastAPI lifespan to create shared clients (Redis, later Kafka and Pinecone) and close them on shutdown.
2. `/health` liveness; `/ready` checks Redis ping, Kafka metadata and Pinecone `describe_index`. Commit.

**Task 4: Service auth**
1. Dependency `require_service_token` comparing `x-service-token` with `hmac.compare_digest`; apply via a router-level dependency to everything except health. Commit.

**Task 5: Registry**
1. Define `IModelRegistry`-style in-process `ModelRegistry` (register loader, lazy `get`, `info`); `GET /models` lists names, versions, device and loaded flags (full registry arrives in 39b). Commit.

**Task 6: Pipeline contract**
1. Write `Stage(ABC)`, `PipelineContext` and `PipelineRunner.run(ctx)` that times each stage into `ctx.timings_ms` and stops on exception with a clear error.
2. Unit-test ordering and timing with trivial stages. Commit and report.

**Structure update (ml-service layout)**
1. Use the layered layout in `01-CONVENTIONS.md` section 7: `core`, `models/{base,registry,classical,deep_learning}`, `training`, `loading`, `prediction`, `api`, `inference`, `workers`, `infrastructure`.
2. Define `BaseMLModel` (load, predict, evaluate, get_model_metadata; no method may raise NotImplementedError in a concrete class), `BaseModelTrainer`, `BaseModelPredictor`, `BaseModelLoader`, `BaseEvaluator` and `BasePreprocessor` as ABCs; use Protocol only for small structural types.
3. The HTTP routes under `api/routes` are `health`, `models` and later internal prediction routes; training and loading are queued jobs or startup actions, not public routes.

## OOP design for this phase (interfaces, base classes, inheritance, injection, polymorphism)
- Interfaces/ABCs: `Stage`, `BasePipeline`, `BasePredictor`, `BasePreprocessor`, `BaseModelTrainer`, `BaseEvaluator` (created as empty documented ABCs now, filled in later phases), `BaseService`, `BaseRepository` only where a Python repository exists.
- Extends/implements: `PipelineRunner(BasePipeline)`. Injected: settings and clients through FastAPI `Depends`. Abstract: `Stage.process`. Overridden: each stage overrides `process`.
- Polymorphism: the runner treats every stage uniformly. Inheritance vs composition: stages inherit the contract; the runner composes a list of stages. Pydantic is used for schemas, not for behaviour classes.

## Database responsibility (which store and why)
No persistent store in the ML service; it reads Redis (frames, stats) and Pinecone (vectors) later. MongoDB is accessed only by the NestJS API.

## Implementation notes
- Keep inference code out of routers: routers call services; services call pipeline stages; stages call model adapters.
- Model adapters expose `warmup()` and are loaded lazily; `/ready` reports which models are loaded.

## Data schema
Config schema (pydantic):
```python
class Settings(BaseSettings):
    kafka_brokers: str; redis_url: str; pinecone_api_key: str; pinecone_index_face: str; pinecone_index_reid: str
    api_base_url: AnyHttpUrl; ml_service_token: SecretStr; model_dir: Path; model_version: str
    device: Literal["cpu", "cuda"] = "cpu"; fp16: bool = False; batch_size: int = 16; batch_max_wait_ms: int = 20
```

## Types and contracts
```python
@dataclass
class PipelineContext:
    event_id: str; camera_id: str; ts_ms: int
    frame: np.ndarray | None = None
    data: dict[str, Any] = field(default_factory=dict)
    timings_ms: dict[str, float] = field(default_factory=dict)
class Stage(ABC):
    name: str
    @abstractmethod
    def process(self, ctx: PipelineContext) -> PipelineContext: ...
```

## Server changes
- `app/core/{settings,logging,errors,security}.py`, `app/registry/model_registry.py`, `app/pipeline/{stage,runner}.py`, routers `health`, `models`.

## Client changes
None.

## UI specification
None.

## SOLID and design patterns
- Pipeline (Stage and Runner), Registry (ModelRegistry), OCP (add a stage without touching the runner), DIP (settings injected via FastAPI dependencies).

## Acceptance criteria (all must be shown with real output)
- pytest covers health, ready (infra up), token rejection, lazy loading, runner order and timings
- /ready reflects a stopped Redis

## Rollback
revert branch

## Docs to update
CODEMAP, ENVIRONMENT, API (ML routes), ARCHITECTURE, PROGRESS, CHANGELOG, TESTING

## Do NOT
install or load detection or embedding models

## End-of-phase report
Output the report format from `00-GLOBAL-RULES.md`, with measured results against the acceptance criteria and the budgets in `docs/PERFORMANCE.md`. Mark anything lacking data or a trained model as BLOCKED instead of faking it.
