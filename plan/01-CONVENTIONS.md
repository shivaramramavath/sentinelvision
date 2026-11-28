# Conventions (read before any phase; every phase file refers to this)

## 0. Always
SOLID, design patterns and DRY. One responsibility per class, depend on interfaces, extend a base class only for genuinely shared behaviour, never copy logic (extract it to `libs`, `shared` or a base class on the third repetition).

## 1. Repository layout
```text
backend/        NestJS (apps/api, apps/worker, libs, modules)
frontend/       Next.js (src/app, features, shared, infrastructure, server)
ml-service/     FastAPI + workers + training (src/...)
contracts/      openapi.json and event JSON Schemas (only shared code)
infra/          compose, MediaMTX, Prometheus, Grafana, Caddy, coturn, MLflow
research/  eval/  docs/  tests/(load, chaos, security)
```

## 2. Backend structure
```text
backend/
  apps/api/src/      main.ts  api.module.ts  bootstrap/{app,swagger,validation,security,websocket}.bootstrap.ts  transports/{http,websocket}
  apps/worker/src/   main.ts  worker.module.ts  bootstrap/worker.bootstrap.ts      (processors, cron, Kafka consumers, outbox relay)
  libs/
    core/            domain/{entities,value-objects,aggregates,events,interfaces}  application/{interfaces,contracts,exceptions,services}
    infrastructure/  database/{mongoose,base,transactions,migrations}  redis/  cache/{interfaces,base,strategies,decorators,constants,utils}
                     messaging/{queue,publishers,processors,events,contracts,outbox}  websocket/{base,adapters,authentication,rooms,publishers,events,filters,interceptors}
                     storage/  email/  external/
    common/  configuration/  observability/{logging,monitoring,tracing,health}
  modules/<feature>/ (four layers, below)
  test/{unit,integration,websocket,e2e,fixtures,support}      (no mocks folder; helpers live in support)
  docker/{api.Dockerfile,worker.Dockerfile,nginx,prometheus}  scripts/  .github/workflows/
```

### 2.1 Feature module (every module, same shape)
```text
<feature>/
  domain/          entities/ value-objects/ aggregates/ interfaces/ events/ enums/        (pure TypeScript, no framework)
  application/     use-cases/ services/ dto/ interfaces/ mappers/ validators/
  infrastructure/  repositories/ schemas/ adapters/
                   cache/{<f>-object-cache.service,<f>-list-cache.service,<f>-cache.keys,<f>-cache.module}.ts
                   messaging/{publishers,processors,contracts}/ + <f>-queue.module.ts
                   websocket/ (only if the feature emits realtime events)
  presentation/    controllers/ guards/ decorators/ dto/
  <feature>.module.ts  <feature>.tokens.ts
```
- Dependency rule: domain imports nothing; application imports domain; infrastructure implements domain and application interfaces; presentation calls use cases. Enforced in CI with an import-boundary check (dependency-cruiser or eslint-plugin-boundaries).
- **One use case per action** (`LoginUseCase`, `ConfirmSightingUseCase`) extending `BaseUseCase<I, O>` (template: logging, optional transaction, error mapping). An application service holds only logic shared by several use cases. **Wherever a phase says "service" for a module action, implement it as a use case.**
- Mongoose schemas live in `infrastructure/schemas`; repositories map schema documents to domain entities (`toDomain`, `toPersistence`) through a mapper. Controllers return DTOs, never entities or documents.
- DI tokens for interfaces live in `<feature>.tokens.ts`.
- Cache hierarchy: `BaseCacheService` -> `BaseObjectCacheService<T>` and `BaseListCacheService<T, F>` -> `<Feature>ObjectCache`, `<Feature>ListCache`. List invalidation bumps a version counter (O(1)). Cache DTOs only, always with a TTL, never secrets.
- Publishers extend `BasePublisher` (validate, envelope, domain event, Kafka, realtime). Processors extend `BaseProcessor`. Repositories extend `BaseRepository`. Gateways extend `BaseGateway` (only features that emit realtime events).
- Write path: use case runs in a unit of work: repository write plus an **outbox** message in one transaction; the worker's outbox relay publishes the event (at-least-once, idempotent consumers); the module's cache listener invalidates caches. Read path: use case, cache `getOrLoad`, repository on a miss, mapper to DTO.
- API app hosts HTTP and sockets. **Worker app hosts** BullMQ processors, cron jobs, Kafka consumers and the outbox relay; it pushes realtime events through the Redis socket emitter.

## 3. Schema conventions (MongoDB)
- `_id`, `createdAt`, `updatedAt`; soft delete adds `deletedAt` and every query filters it by default. Indexes are declared in the schema and created by migrations (autoIndex off).
- Enums are shared string enums. References are ObjectIds; no unbounded embedded arrays. All timestamps are UTC.

## 4. Shared types
```ts
type Id = string; type IsoDate = string;
interface ApiMeta { requestId: string; page?: PageMeta }
interface PageMeta { limit: number; nextCursor: string | null; total?: number }
interface ApiError { code: string; message: string; details?: Record<string, unknown> }
interface ApiEnvelope<T> { data: T | null; error: ApiError | null; meta: ApiMeta }
type Paginated<T> = { items: T[]; page: PageMeta }
```
Error codes are `DOMAIN_UPPER_SNAKE` (`AUTH_INVALID_CREDENTIALS`, `CASE_INVALID_TRANSITION`, `CONSENT_REQUIRED`).

## 5. Event conventions
Domain events: past-tense immutable classes in `domain/events`. Integration events (Kafka, sockets): JSON Schema in `contracts/events` with `schemaVersion`, `eventId`, `ts`. Queue jobs carry ids, not blobs; processors are idempotent. Outbox delivery is at-least-once.

## 6. Frontend structure (authenticated data is fetched on the client)
```text
frontend/
  public/{images,icons,fonts,assets}
  src/
    app/        (public)/ (auth)/ (dashboard)/ (mobile)/  api/health/route.ts  layout.tsx providers.tsx loading.tsx error.tsx not-found.tsx globals.css
                each major route: loading.tsx error.tsx not-found.tsx; each parallel slot: page loading error default
    features/<feature>/  components/ hooks/ services/ api/ schemas/ stores/ types/ sockets/(if realtime) index.ts
    shared/     components/{ui,layout,navigation,feedback,data-display,forms,map,skeletons}  hooks/ services/ providers/ stores/ schemas/ types/ constants/ utils/ config/
    infrastructure/  api/{base,client,errors,types}  websocket/{base,client,managers,types}  state/{query,zustand}  storage/{cookie,browser}  webrtc/
    server/     server-only helpers (environment, public data). No authenticated fetching and no server-side session (decision A).
    types/
  tests/{unit,integration,e2e,support}   middleware.ts (cookie-presence redirect only)
```
- `api/` holds raw endpoint calls built on `BaseApiService`; `services/` holds mapping and view models; `hooks/` hold TanStack Query hooks; stores hold UI and auth state only.
- Server Components by default; client islands for forms, filters, maps, sockets, charts. Zustand selectors only.

## 7. ML service structure
```text
ml-service/
  src/
    main.py app.py  config/{settings,model_config}.py
    core/        interfaces/{model,trainer,predictor}.py  exceptions/  types/
    models/      base/{base_model,base_trainer,base_predictor,base_model_loader,base_evaluator,base_preprocessor}.py
                 registry/{model_registry,model_factory}.py   classical/{classification,regression,fusion}   deep_learning/{detection,face,reid,cnn,rnn,transformers}
    training/    trainers/  strategies/  pipelines/  schemas/        loading/{loaders,strategies,services,schemas}
    prediction/  predictors/  services/  schemas/                    api/{routes,dependencies,middleware}
    inference/   pipeline/ (live stages)  matching/  monitoring/  shadow/  perf/
    workers/     sampler/  pipeline/ (Kafka consumer)  training/ (jobs)
    infrastructure/  storage/  logging/  kafka/  redis/  pinecone/  tracking/ (MLflow)
  datasets/{raw,processed}  artifacts/{models,preprocessors}  configs/models  tests/{unit,integration,api}  scripts/  pyproject.toml  Dockerfile
```
- `BaseMLModel` (load, predict, evaluate, get_model_metadata; every method implemented in subclasses, none raises NotImplementedError) is the model contract; `BaseModelTrainer` trains; `BaseModelPredictor` serves; `BaseModelLoader` loads verified artifacts; `TrainingPipeline` receives data loader, preprocessor, feature engineer, trainer, evaluator, registry and tracker by injection.
- Training is a queued job in a worker process (never in the HTTP event loop); a failed gate registers nothing and records a gate report. HTTP routes for training or loading are internal, service-token only, and only enqueue or read.

## 8. UI specification (black and white, minimal)
- Palette: bg `#fff`, text `#0a0a0a`, border `#e5e5e5`, muted `#737373`; dark mode inverts. Status colour only as an 8px dot with a text label.
- Type: Geist 14px; title 20px/600; 8px grid; max width 1280px; 8px radius; 1px borders; no shadows or gradients; motion 150 ms only.
- Page anatomy: PageHeader, filter bar, content, pagination. Four states for every data view: loading (matching skeleton), empty (one sentence and one action), error (message, reference, Retry), content.
- Tables 44px rows, cards on small screens; forms single column with inline validation; dialogs for confirmations, right sheets (480px) for detail; toasts for success, banners for persistent problems; keyboard reachable; focus ring visible.
- A match is always shown as "Possible match" with a band, never as a name or a verdict.

## 9. SOLID and patterns
| Principle | Where |
|---|---|
| Single responsibility | use case, repository, mapper, publisher, processor, cache each do one job |
| Open/closed | new strategy (threshold, policy, journey, quality) without editing callers |
| Liskov | adapters and subclasses honour base contracts; contract tests per base class |
| Interface segregation | small interfaces (`IVectorStore`, `IMediaStorage`, `ICacheService`, `IEventPublisher`, `IModelRegistry`) |
| Dependency inversion | use cases depend on interfaces and tokens; vendors only in `libs/infrastructure` |

Patterns: Repository, Adapter, Factory, Strategy, Observer/events, Command, State, Chain of Responsibility, Template Method (BaseUseCase, BaseProcessor, BasePublisher, BaseModelTrainer), Pipeline, Registry, Outbox, Unit of Work.
