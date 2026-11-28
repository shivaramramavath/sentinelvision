# Code Map

Status: planned structure; each tree below is created in its phase. Every file starts with a header comment (role and pattern). Authoritative layout: `phases/01-CONVENTIONS.md`.

## Repository
```text
backend/      NestJS: apps/api, apps/worker, libs, modules, test, docker, scripts
frontend/     Next.js: src/app, features, shared, infrastructure, server
ml-service/   FastAPI + workers + training: src/{core,models,training,loading,prediction,api,inference,workers,infrastructure}
contracts/    openapi.json and event JSON Schemas (only shared code)
infra/        compose, MediaMTX, Prometheus, Grafana, Caddy, coturn, MLflow
research/  eval/  docs/  tests/(load, chaos, security)
```

## Dependency rules
1. Backend: domain imports nothing; application imports domain; infrastructure implements interfaces; presentation calls use cases. Enforced in CI (import-boundary check).
2. Modules never import another module's infrastructure; cross-module calls use exported use cases or events.
3. Vendor SDKs appear only in `backend/libs/infrastructure`. Use cases depend on interfaces and DI tokens from `<feature>.tokens.ts`.
4. The API app hosts HTTP and sockets. The worker app hosts processors, cron, Kafka consumers and the outbox relay.
5. Web talks only to the API through the generated client; authenticated data is fetched on the client; no server-side session.
6. Search `libs`, `shared` and base classes before writing new code; extract on the third repetition.

## Backend feature module (every module)
```text
domain/ (entities, value-objects, aggregates, interfaces, events, enums)   application/ (use-cases, services, dto, interfaces, mappers, validators)
infrastructure/ (repositories, schemas, adapters, cache/{object,list}, messaging/{publishers,processors,contracts}, websocket if realtime)
presentation/ (controllers, guards, decorators, dto)   <feature>.module.ts  <feature>.tokens.ts
```
Base classes: BaseEntity, BaseException, BaseRepository, BaseMapper, BaseUseCase, BaseService, BaseCacheService, BaseObjectCacheService, BaseListCacheService, BasePublisher, BaseProcessor, BaseEventHandler, BaseScheduledJob, BaseCommand, BaseGateway, BaseSocketService, BaseSocketPublisher, BaseMLClient.

## ML base classes
BaseMLModel, BaseModelTrainer, BaseModelPredictor, BaseModelLoader, BaseEvaluator, BasePreprocessor, BasePipeline, Stage, BaseScorer, BaseWorker.

## Where to change things
| Task | Edit |
|---|---|
| Add a role or permission | `backend/modules/rbac` (permissions enum and map) |
| Swap vector DB or media storage | implement the interface in `backend/libs/infrastructure` |
| Add a notification channel | new class implementing the channel interface in `modules/alerts/infrastructure/adapters` |
| Add a quality gate predicate | new class in `ml-service/src/inference/pipeline/gate`, register in the chain |
| Change verification rules | `modules/verification/application/services/verification.policy.ts` (never in ML) |
| Change thresholds or switches | admin settings (ThresholdProfile, VerificationSettings), not code |
| Add a map layer | class extending `BaseMapLayer` in `frontend/src/shared/components/map` |
| Add a scheduled job | class extending `BaseScheduledJob` in `backend/apps/worker/src/jobs` |
| New embedder version | register in the model registry, reindex into a new vector index (blue and green) |

## Files created per phase

### Phase 01: Monorepo and CI pipeline
```text
.github/workflows/ci.yml  .husky/  commitlint.config.cjs  pnpm-workspace.yaml  .nvmrc  .editorconfig  .gitignore  .dependency-cruiser.cjs
backend/apps/api/src/{main.ts,api.module.ts,bootstrap/}  backend/apps/worker/src/{main.ts,worker.module.ts}  backend/libs/  backend/modules/  backend/test/{unit,integration,e2e,fixtures,support}
frontend/src/app/{layout.tsx,page.tsx}  frontend/src/{features,shared,infrastructure,server}/
ml-service/src/{main.py,app.py}  ml-service/tests/test_health.py
contracts/  infra/README.md
```

### Phase 02: Docker infra (Redis, Kafka) and test-data strategy
```text
infra/docker-compose.yml
infra/scripts/create-topics.sh
backend/test/support/namespace.ts
ml-service/tests/conftest.py
tests/data/README.md
```

### Phase 03: MongoDB, Pinecone and Cloudinary adapters
```text
backend/libs/core/domain/{entities/base.entity.ts,interfaces/repository.interface.ts,value-objects/}
backend/libs/core/application/{exceptions/base.exception.ts,contracts/base.mapper.ts,services/base.service.ts}
backend/libs/configuration/{configuration.module.ts,validation.schema.ts,database.config.ts}
backend/libs/infrastructure/database/{database.module.ts,mongoose/,base/base.repository.ts}
backend/libs/infrastructure/external/vector/{vector-store.interface,pinecone.adapter}.ts
backend/libs/infrastructure/storage/{media-storage.interface,cloudinary.adapter}.ts
backend/scripts/pinecone-setup.ts  backend/libs/observability/health/connections-status.service.ts
```

### Phase 03b: Migrations and index management
```text
backend/libs/infrastructure/database/migrations/  0001-baseline.ts
backend/libs/infrastructure/database/ migration.runner.ts  migration.helpers.ts
backend/scripts/ migrate.ts  index-drift-check.ts
docs/MIGRATIONS.md
```

### Phase 04: NestJS core skeleton
```text
backend/apps/api/src/{main.ts,api.module.ts,bootstrap/{app,swagger,validation,security}.bootstrap.ts}
backend/libs/common/{filters/all-exceptions.filter.ts,interceptors/response.interceptor.ts,pipes/,middleware/request-id.middleware.ts,decorators/raw-response.decorator.ts}
backend/libs/observability/{logging/,health/{health.module.ts,health.controller.ts,probes/}}
```

### Phase 05: Redis cache and BullMQ foundation
```text
backend/libs/infrastructure/redis/{redis.module,redis.service,redis.constants,redis.config,redis.health}.ts
backend/libs/infrastructure/cache/{interfaces/cache-service.interface.ts,base/{base-cache,base-object-cache,base-list-cache}.service.ts,strategies/,decorators/,constants/cache-keys.ts,utils/,cache.module.ts}
backend/libs/infrastructure/messaging/{queue/{queue.factory,queue-names}.ts,publishers/{publisher.interface,base.publisher}.ts,processors/base.processor.ts,write-behind.buffer.ts,messaging.module.ts}
```

### Phase 05b: Worker app, unit of work and transactional outbox
```text
backend/apps/worker/src/{main.ts,worker.module.ts,bootstrap/worker.bootstrap.ts}
backend/libs/infrastructure/database/transactions/{unit-of-work.interface,mongo.unit-of-work}.ts
backend/libs/infrastructure/messaging/outbox/{outbox.entity,outbox.repository,outbox.publisher,outbox.relay}.ts  dispatchers/{queue,kafka,domain-event}.dispatcher.ts
backend/libs/core/application/services/base-use-case.ts  backend/docker/worker.Dockerfile
```

### Phase 06: FastAPI skeleton
```text
ml-service/src/{main.py,app.py,config/{settings,model_config}.py}
ml-service/src/core/{interfaces/{model,trainer,predictor}.py,exceptions/,types/}
ml-service/src/models/base/{base_model,base_trainer,base_predictor,base_model_loader,base_evaluator,base_preprocessor}.py  models/registry/{model_registry,model_factory}.py
ml-service/src/{training,loading,prediction}/...  ml-service/src/api/{routes/{health,models}.py,dependencies/,middleware/}
ml-service/src/inference/pipeline/{stage,runner,context}.py  ml-service/src/infrastructure/{storage,logging,kafka,redis,pinecone,tracking}/
ml-service/{datasets,artifacts,configs}/  ml-service/tests/{unit,integration,api}  ml-service/pyproject.toml  ml-service/Dockerfile
```

### Phase 07: Next.js shell and design system
```text
frontend/src/app/{(public),(auth),(dashboard),(mobile)}/...  app/layout.tsx  app/providers.tsx  app/loading.tsx  app/error.tsx  app/not-found.tsx  app/globals.css  app/api/health/route.ts
frontend/src/shared/components/{ui/,layout/{sidebar,topbar,bottom-tabs,breadcrumbs,command-palette,page-header,theme-toggle}.tsx,feedback/{empty-state,confirm-dialog}.tsx,data-display/{data-table,status-dot}.tsx,skeletons/index.tsx}
frontend/src/shared/{providers/{query,theme}-provider.tsx,stores/ui.store.ts,config/nav.ts,utils/cn.ts}
frontend/src/infrastructure/{api/{base/base-api.service.ts,client/{axios.client,axios.interceptors,axios.config}.ts,errors/api-error.ts},state/query/{query-client,query-keys}.ts}
frontend/components.json  frontend/playwright.config.ts  frontend/tests/{unit/,e2e/shell.spec.ts}
```

### Phase 07b: Frontend rendering foundation
```text
frontend/src/shared/components/feedback/skeletons/{page,dashboard,table,card,chart,form,detail}-skeleton.tsx  index.ts
frontend/src/shared/components/feedback/{segment-error,not-found-view}.tsx
frontend/src/app/(dashboard)/admin/system/{layout,page,loading,error,not-found}.tsx  @system/{page,loading,error,default}.tsx
frontend/src/server/{env,fetch,health.service}.ts  frontend/scripts/new-segment.ts
frontend/eslint.config.mjs  frontend/tests/{unit/{skeletons,error-not-found,new-segment,server-fetch}.test.ts*,e2e/rendering.spec.ts}
docs/FRONTEND_RENDERING.md
```

### Phase 08: API and event contracts
```text
contracts/openapi.json  contracts/events/{frames.raw,tracks.updated,matches.candidate,candidates.emitted,camera.events,audit.events}.v1.json  contracts/events/samples/
backend/scripts/export-openapi.ts  backend/tsconfig.openapi.json  backend/libs/infrastructure/messaging/events/base-event.handler.ts  backend/libs/common/events/event-validator.ts
frontend/src/infrastructure/api/generated/schema.d.ts  frontend/src/lib/api/http.ts
ml-service/src/core/types/events.py  ml-service/tests/unit/test_event_contracts.py  backend/test/unit/event-contracts.spec.ts
docs/CONTRACTS.md
```

### Phase 09: Observability baseline
```text
backend/libs/common/observability/{tracing,metrics,metrics.interceptor,request-context}.ts  backend/libs/observability/metrics/metrics.controller.ts
ml-service/src/core/{tracing,metrics}.py  ml-service/src/api/{middleware/request_id.py,routes/metrics.py}
infra/prometheus/{prometheus,alerts}.yml  infra/otel/otel-collector-config.yml  infra/grafana/{datasources/prometheus.yml,dashboards/{dashboards.yml,sentinelvision-overview.json}}
backend/test/unit/{trace-propagation,metrics,slow-log}.spec.ts  ml-service/tests/api/test_metrics.py
docs/PERFORMANCE.md
```

### Phase 10: Data collection, consent and annotation
```text
docs/DATA_PLAN.md  docs/consent/ (templates only)
research/verify_manifest.py
data/ (outside git) manifests/  annotations/  footage/
```

### Phase 11: Offline ML feasibility spike
```text
research/{pipeline.py,gate_rates.py,separability.py,benchmark.py}
research/reports/spike-YYYYMMDD.md
docs/decisions/ml-feasibility.md
```

### Phase 11b: Experiment tracking and dataset versioning
```text
infra/docker-compose.yml (mlflow service)
ml-service/src/infrastructure/tracking/{tracker.py,mlflow_tracker.py,dataset_registry.py,manifest.py}
```

### Phase 12: Registration, email verification and password reset
```text
backend/modules/users/
  domain/          entities/{user.entity.ts}  value-objects/  events/  interfaces/{user-repository.interface.ts}  enums/
  application/     use-cases/{get-user.use-case.ts,list-users.use-case.ts,update-profile.use-case.ts}  services/  dto/  mappers/{user.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{user.repository.ts}  schemas/{user.schema.ts}  cache/{users-object-cache.service,users-list-cache.service,users-cache.keys,users-cache.module}.ts  messaging/{publishers/users.publisher.ts,contracts/}  users-queue.module.ts
  presentation/    controllers/{users.controller.ts}  guards/  decorators/  dto/
  users.module.ts  users.tokens.ts

backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{register-user.use-case.ts,verify-email.use-case.ts,resend-verification.use-case.ts,forgot-password.use-case.ts,reset-password.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (auth also holds infrastructure/security/{password-hasher,token}.ts)

backend/modules/mail/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{send-email.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{mail-object-cache.service,mail-list-cache.service,mail-cache.keys,mail-cache.module}.ts  messaging/{publishers/mail.publisher.ts,processors/{email.processor.ts},contracts/}  mail-queue.module.ts
  presentation/    controllers/{mail.controller.ts}  guards/  decorators/  dto/
  mail.module.ts  mail.tokens.ts
  (infrastructure/adapters/brevo.adapter.ts, templates/)
```

### Phase 13: Login, access token and refresh token
```text
backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{login.use-case.ts,refresh-token.use-case.ts,logout.use-case.ts,get-current-user.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (infrastructure/security/{token.service,redis-session.store,login-throttle}.ts, presentation/guards/jwt-auth.guard.ts)
```

### Phase 14: Session management and reuse detection
```text
backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{list-sessions.use-case.ts,revoke-session.use-case.ts,revoke-all-sessions.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (application/services/session-limit.strategy.ts, listeners in infrastructure/messaging)
```

### Phase 15: Roles, permissions and four-eyes guard
```text
backend/modules/rbac/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{get-permissions.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{rbac-object-cache.service,rbac-list-cache.service,rbac-cache.keys,rbac-cache.module}.ts  messaging/{publishers/rbac.publisher.ts,contracts/}  rbac-queue.module.ts
  presentation/    controllers/{rbac.controller.ts}  guards/  decorators/  dto/
  rbac.module.ts  rbac.tokens.ts
  (domain/enums/{roles,permissions}.enum.ts, application/services/role-permissions.resolver.ts, presentation/guards/{roles,permissions,deny-by-default,four-eyes}.guard.ts)

backend/modules/users/
  domain/          entities/{user.entity.ts}  value-objects/  events/  interfaces/{user-repository.interface.ts}  enums/
  application/     use-cases/{update-user-role.use-case.ts,update-user-status.use-case.ts,delete-user.use-case.ts}  services/  dto/  mappers/{user.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{user.repository.ts}  schemas/{user.schema.ts}  cache/{users-object-cache.service,users-list-cache.service,users-cache.keys,users-cache.module}.ts  messaging/{publishers/users.publisher.ts,contracts/}  users-queue.module.ts
  presentation/    controllers/{users.controller.ts}  guards/  decorators/  dto/
  users.module.ts  users.tokens.ts
```

### Phase 16: OAuth sign-in (Google and GitHub)
```text
backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{o-auth-login.use-case.ts,exchange-o-auth-code.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (infrastructure/adapters/{base-oauth,google,github}.provider.ts)
```

### Phase 17: Frontend auth and protected routes
```text
frontend/src/app/(auth)/{layout.tsx,loading.tsx,error.tsx,not-found.tsx,{login,register,verify-email,forgot-password,reset-password,oauth/callback}/page.tsx}  frontend/src/app/403/page.tsx
frontend/src/features/auth/{components/{login-form,register-form,forgot-password-form,reset-password-form,verify-email-view,oauth-callback-view,password-strength,oauth-buttons,auth-provider,role-guard,can,forbidden-view}.tsx,hooks/{use-login,use-register,use-auth}.ts,services/auth.service.ts,api/auth.api.ts,schemas/auth.schema.ts,stores/auth.store.ts,types/auth.types.ts,utils/error-messages.ts,index.ts}
frontend/src/features/users/{api,services,stores,types}/  frontend/src/lib/{api/index.ts,auth/route-access.ts}  frontend/src/shared/config/route-access.ts  frontend/src/middleware.ts  frontend/next.config.ts
frontend/tests/{unit/auth-refresh.test.ts,e2e/auth.spec.ts}  backend/scripts/seed-e2e-roles.ts
```

### Phase 18: Step-up authentication and profile
```text
backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{step-up.use-case.ts,send-step-up-otp.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
  (presentation/guards/step-up.guard.ts)

backend/modules/users/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{change-password.use-case.ts,update-profile.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{users-object-cache.service,users-list-cache.service,users-cache.keys,users-cache.module}.ts  messaging/{publishers/users.publisher.ts,contracts/}  users-queue.module.ts
  presentation/    controllers/{users.controller.ts}  guards/  decorators/  dto/
  users.module.ts  users.tokens.ts
frontend/src/app/(dashboard)/profile/  frontend/src/features/profile/components/{profile-form,password-form,sessions-table}.tsx  frontend/src/features/auth/components/step-up-dialog.tsx  hooks/use-step-up.ts
```

### Phase 19: Audit ledger (hash chain)
```text
backend/modules/audit/
  domain/          entities/{audit-entry.entity.ts}  value-objects/  events/  interfaces/{audit-entry-repository.interface.ts}  enums/
  application/     use-cases/{record-audit.use-case.ts,verify-audit-chain.use-case.ts,search-audit.use-case.ts}  services/  dto/  mappers/{audit-entry.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{audit-entry.repository.ts}  schemas/{audit-entry.schema.ts}  cache/{audit-object-cache.service,audit-list-cache.service,audit-cache.keys,audit-cache.module}.ts  messaging/{publishers/audit.publisher.ts,processors/{audit.processor.ts},contracts/}  audit-queue.module.ts
  presentation/    controllers/{audit.controller.ts}  guards/  decorators/  dto/
  audit.module.ts  audit.tokens.ts
```

### Phase 20: Camera entity and CRUD
```text
backend/modules/cameras/
  domain/          entities/{camera.entity.ts}  value-objects/  events/  interfaces/{camera-repository.interface.ts}  enums/
  application/     use-cases/{create-camera.use-case.ts,update-camera.use-case.ts,delete-camera.use-case.ts,get-camera.use-case.ts,list-cameras.use-case.ts,get-camera-map.use-case.ts,reveal-rtsp-url.use-case.ts}  services/  dto/  mappers/{camera.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{camera.repository.ts}  schemas/{camera.schema.ts}  cache/{cameras-object-cache.service,cameras-list-cache.service,cameras-cache.keys,cameras-cache.module}.ts  messaging/{publishers/cameras.publisher.ts,contracts/}  cameras-queue.module.ts
                   websocket/{cameras.gateway,cameras.socket.service,cameras.socket.publisher,cameras.socket.events,cameras.socket.module}.ts
  presentation/    controllers/{cameras.controller.ts}  guards/  decorators/  dto/
  cameras.module.ts  cameras.tokens.ts
  (application/services/camera-ingest.factory.ts, infrastructure/adapters/aes-gcm.secret-box.ts)
```

### Phase 21: Mobile registration and admin approval
```text
backend/modules/devices/
  domain/          entities/{camera-device.entity.ts}  value-objects/  events/  interfaces/{camera-device-repository.interface.ts}  enums/
  application/     use-cases/{register-device.use-case.ts,approve-device.use-case.ts,reject-device.use-case.ts,revoke-device.use-case.ts,get-my-device.use-case.ts,list-devices.use-case.ts}  services/  dto/  mappers/{camera-device.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{camera-device.repository.ts}  schemas/{camera-device.schema.ts}  cache/{devices-object-cache.service,devices-list-cache.service,devices-cache.keys,devices-cache.module}.ts  messaging/{publishers/devices.publisher.ts,contracts/}  devices-queue.module.ts
                   websocket/{devices.gateway,devices.socket.service,devices.socket.publisher,devices.socket.events,devices.socket.module}.ts
  presentation/    controllers/{devices.controller.ts}  guards/  decorators/  dto/
  devices.module.ts  devices.tokens.ts

backend/modules/auth/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{mobile-register.use-case.ts,mobile-login.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{auth-object-cache.service,auth-list-cache.service,auth-cache.keys,auth-cache.module}.ts  messaging/{publishers/auth.publisher.ts,contracts/}  auth-queue.module.ts
  presentation/    controllers/{auth.controller.ts}  guards/  decorators/  dto/
  auth.module.ts  auth.tokens.ts
frontend/src/app/mobile/{login,register,device}/  frontend/src/features/mobile/components/{device-status-card,register-device-form}.tsx  frontend/src/features/cameras/components/devices-tab.tsx
```

### Phase 22: Socket gateway
```text
backend/libs/infrastructure/websocket/{websocket.module,websocket.constants,websocket.config}.ts
backend/libs/infrastructure/websocket/base/{base.gateway,base.socket.service,base.socket.publisher}.ts  adapters/{redis-io.adapter,websocket.adapter}.ts
backend/libs/infrastructure/websocket/authentication/{socket-auth.guard,socket-auth.middleware,socket-user.decorator}.ts  rooms/{room-manager.service,room.constants}.ts
backend/libs/infrastructure/websocket/{publishers/websocket.publisher.ts,events/{websocket-event.interface,websocket-event.types}.ts,filters/websocket-exception.filter.ts,interceptors/websocket-logging.interceptor.ts}
backend/modules/<feature>/infrastructure/websocket/{<f>.gateway,<f>.socket.service,<f>.socket.publisher,<f>.socket.events,<f>.socket.module}.ts   (only features that emit realtime events)
backend/apps/worker uses the Redis socket emitter (libs/infrastructure/websocket/publishers) to emit from processors
frontend/src/infrastructure/websocket/{base/{base-socket.service,socket.interface}.ts,client/{socket.client,socket.config,socket.events}.ts,managers/socket-manager.ts,types/}
frontend/src/shared/providers/socket-provider.tsx  frontend/src/features/notifications/sockets/{notification.socket,notification.events}.ts
```

### Phase 23: MediaMTX infra and path provisioning
```text
backend/modules/stream/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{provision-paths.use-case.ts,remove-paths.use-case.ts,authorize-stream-access.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{stream-object-cache.service,stream-list-cache.service,stream-cache.keys,stream-cache.module}.ts  messaging/{publishers/stream.publisher.ts,processors/{stream-provision.processor.ts},contracts/}  stream-queue.module.ts
  presentation/    controllers/{stream.controller.ts}  guards/  decorators/  dto/
  stream.module.ts  stream.tokens.ts
  (infrastructure/adapters/media-mtx.adapter.ts)
infra/mediamtx/mediamtx.yml
```

### Phase 24: CCTV ingest and live preview
```text
backend/modules/stream/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{issue-view-token.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{stream-object-cache.service,stream-list-cache.service,stream-cache.keys,stream-cache.module}.ts  messaging/{publishers/stream.publisher.ts,contracts/}  stream-queue.module.ts
  presentation/    controllers/{stream.controller.ts}  guards/  decorators/  dto/
  stream.module.ts  stream.tokens.ts
frontend/src/features/cameras/components/live-preview.tsx  frontend/src/features/cameras/hooks/use-whep-player.ts  frontend/src/infrastructure/webrtc/{base-peer-client,whep-client}.ts  app/(dashboard)/cameras/[id]/{page,loading,error,not-found}.tsx
```

### Phase 25: Mobile WebRTC publishing
```text
backend/modules/stream/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{issue-publish-token.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{stream-object-cache.service,stream-list-cache.service,stream-cache.keys,stream-cache.module}.ts  messaging/{publishers/stream.publisher.ts,contracts/}  stream-queue.module.ts
  presentation/    controllers/{stream.controller.ts}  guards/  decorators/  dto/
  stream.module.ts  stream.tokens.ts
frontend/src/app/mobile/stream/{page,loading,error}.tsx  frontend/src/features/mobile/components/{camera-preview,stream-controls,stream-status}.tsx  frontend/src/features/mobile/hooks/use-publisher.ts  frontend/src/infrastructure/webrtc/whip-client.ts
```

### Phase 26: Mobile resilience
```text
frontend/public/{manifest.webmanifest,sw.js,icons/}
frontend/src/features/mobile/hooks/{use-wake-lock,use-network-quality,use-battery}.ts  frontend/src/infrastructure/webrtc/quality-policy.ts
frontend/src/features/mobile/components/{install-prompt,connection-banner}.tsx
```

### Phase 27: Heartbeat and camera status
```text
backend/modules/cameras/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{record-heartbeat.use-case.ts,apply-camera-status.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{cameras-object-cache.service,cameras-list-cache.service,cameras-cache.keys,cameras-cache.module}.ts  messaging/{publishers/cameras.publisher.ts,contracts/}  cameras-queue.module.ts
  presentation/    controllers/{cameras.controller.ts}  guards/  decorators/  dto/
  cameras.module.ts  cameras.tokens.ts
  (jobs run in backend/apps/worker: offline-sweeper.job, cctv-poller.job)
```

### Phase 28: Clock synchronisation
```text
backend/modules/time/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{sync-time.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{time-object-cache.service,time-list-cache.service,time-cache.keys,time-cache.module}.ts  messaging/{publishers/time.publisher.ts,contracts/}  time-queue.module.ts
  presentation/    controllers/{time.controller.ts}  guards/  decorators/  dto/
  time.module.ts  time.tokens.ts

backend/modules/cameras/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{record-clock-offset.use-case.ts,set-manual-clock-offset.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{cameras-object-cache.service,cameras-list-cache.service,cameras-cache.keys,cameras-cache.module}.ts  messaging/{publishers/cameras.publisher.ts,contracts/}  cameras-queue.module.ts
  presentation/    controllers/{cameras.controller.ts}  guards/  decorators/  dto/
  cameras.module.ts  cameras.tokens.ts
frontend/src/features/mobile/hooks/use-clock-sync.ts  frontend/src/features/cameras/components/clock-card.tsx
```

### Phase 29: Cameras page, map and topology
```text
backend/modules/topology/
  domain/          entities/{topology-edge.entity.ts}  value-objects/  events/  interfaces/{topology-edge-repository.interface.ts}  enums/
  application/     use-cases/{upsert-edge.use-case.ts,delete-edge.use-case.ts,list-edges.use-case.ts}  services/  dto/  mappers/{topology-edge.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{topology-edge.repository.ts}  schemas/{topology-edge.schema.ts}  cache/{topology-object-cache.service,topology-list-cache.service,topology-cache.keys,topology-cache.module}.ts  messaging/{publishers/topology.publisher.ts,contracts/}  topology-queue.module.ts
  presentation/    controllers/{topology.controller.ts}  guards/  decorators/  dto/
  topology.module.ts  topology.tokens.ts
frontend/src/app/(dashboard)/cameras/{page,layout,loading,error}.tsx  @modal/{(.)[id]/page,default}.tsx  [id]/page.tsx
frontend/src/shared/components/map/{camera-map,camera-marker,fov-layer,topology-layer,base-map-layer,map-legend}.tsx  frontend/src/shared/utils/geo/fov.ts
frontend/src/features/cameras/components/{camera-form-sheet,camera-table,camera-detail,topology-editor}.tsx
```

### Phase 30: Case entity and CRUD
```text
backend/modules/cases/
  domain/          entities/{case.entity.ts}  value-objects/  events/  interfaces/{case-repository.interface.ts}  enums/
  application/     use-cases/{create-case.use-case.ts,update-case.use-case.ts,change-case-status.use-case.ts,activate-case.use-case.ts,close-case.use-case.ts,get-case.use-case.ts,list-cases.use-case.ts}  services/  dto/  mappers/{case.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{case.repository.ts}  schemas/{case.schema.ts}  cache/{cases-object-cache.service,cases-list-cache.service,cases-cache.keys,cases-cache.module}.ts  messaging/{publishers/cases.publisher.ts,contracts/}  cases-queue.module.ts
                   websocket/{cases.gateway,cases.socket.service,cases.socket.publisher,cases.socket.events,cases.socket.module}.ts
  presentation/    controllers/{cases.controller.ts}  guards/  decorators/  dto/
  cases.module.ts  cases.tokens.ts
  (domain/aggregates/case.aggregate.ts with the state machine; application/services/case-number.service.ts)
frontend/src/app/(dashboard)/cases/{page,new/page,[id]/layout,[id]/overview,...}  frontend/src/features/cases/components/{case-table,case-filters,case-form,case-header,case-tabs,priority-badge,status-badge}.tsx
```

### Phase 31: Reference photo upload and storage
```text
backend/modules/references/
  domain/          entities/{reference-image.entity.ts}  value-objects/  events/  interfaces/{reference-image-repository.interface.ts}  enums/
  application/     use-cases/{check-reference-photo.use-case.ts,upload-reference.use-case.ts,delete-reference.use-case.ts,list-references.use-case.ts}  services/  dto/  mappers/{reference-image.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{reference-image.repository.ts}  schemas/{reference-image.schema.ts}  cache/{references-object-cache.service,references-list-cache.service,references-cache.keys,references-cache.module}.ts  messaging/{publishers/references.publisher.ts,processors/{enroll-reference.processor.ts},contracts/}  references-queue.module.ts
                   websocket/{references.gateway,references.socket.service,references.socket.publisher,references.socket.events,references.socket.module}.ts
  presentation/    controllers/{references.controller.ts}  guards/  decorators/  dto/
  references.module.ts  references.tokens.ts
  (application/validators/{file-type,size,dimension,count}.validator.ts, infrastructure/adapters/sharp-image.sanitizer.ts)
frontend/src/features/references/components/{reference-uploader,reference-grid,reference-card,reference-viewer}.tsx
```

### Phase 32: Camera consent and purpose registry
```text
backend/modules/consent/
  domain/          entities/{consent-record.entity.ts}  value-objects/  events/  interfaces/{consent-record-repository.interface.ts}  enums/
  application/     use-cases/{create-consent.use-case.ts,renew-consent.use-case.ts,revoke-consent.use-case.ts,get-consent.use-case.ts,list-active-cameras.use-case.ts}  services/  dto/  mappers/{consent-record.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{consent-record.repository.ts}  schemas/{consent-record.schema.ts}  cache/{consent-object-cache.service,consent-list-cache.service,consent-cache.keys,consent-cache.module}.ts  messaging/{publishers/consent.publisher.ts,contracts/}  consent-queue.module.ts
  presentation/    controllers/{consent.controller.ts}  guards/  decorators/  dto/
  consent.module.ts  consent.tokens.ts
frontend/src/features/cameras/components/{consent-card,consent-form-sheet,consent-badge}.tsx
```

### Phase 33: ML detection and quality gate service
```text
ml-service/src/models/{yolo_person,scrfd_face,pose}.py
ml-service/src/inference/pipeline/gate/{chain,predicate,predicates_face,predicates_body,quality}.py  ml-service/config/gate.yaml
ml-service/src/api/routes/{detect,quality}.py  ml-service/scripts/gate_report.py
```

### Phase 34: Embeddings and enrollment
```text
backend/modules/watchlist/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{sync-watchlist.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{watchlist-object-cache.service,watchlist-list-cache.service,watchlist-cache.keys,watchlist-cache.module}.ts  messaging/{publishers/watchlist.publisher.ts,processors/{watchlist-sync.processor.ts},contracts/}  watchlist-queue.module.ts
  presentation/    controllers/{watchlist.controller.ts}  guards/  decorators/  dto/
  watchlist.module.ts  watchlist.tokens.ts
ml-service/src/models/{arcface,osnet}.py  ml-service/src/prediction/services/{enroll,pose_binner}.py  ml-service/src/infrastructure/pinecone_store.py  ml-service/src/api/routes/{embed,enroll}.py
```

### Phase 35: Frame sampler and Kafka
```text
ml-service/src/workers/sampler/{main,camera_registry,stream_reader,motion_gate,frame_store,sampling_policy}.py
ml-service/src/core/base_worker.py  ml-service/src/infrastructure/{kafka_producer,redis_frame_store}.py
```

### Phase 36: Detection, tracking and the consumer
```text
ml-service/src/workers/pipeline/{consumer,frame_handler,idempotency,retry_dlq,tracker_registry,track_state,embed_schedule,batcher}.py
ml-service/src/inference/pipeline/stages/{frame_load,person_detect,track,gate,embed,publish}.py  ml-service/src/inference/pipeline/pipeline_factory.py
```

### Phase 37: Matcher, pose weighting and per-camera normalisation
```text
ml-service/src/inference/matching/{base_scorer,matcher,pose_weights,case_score,camera_stats,explain}.py  ml-service/src/inference/pipeline/stages/match.py  ml-service/scripts/match_harness.py
```

### Phase 38: Temporal consistency and camera plausibility
```text
backend/modules/context/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{build-context.use-case.ts,get-context.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{context-object-cache.service,context-list-cache.service,context-cache.keys,context-cache.module}.ts  messaging/{publishers/context.publisher.ts,contracts/}  context-queue.module.ts
  presentation/    controllers/{context.controller.ts}  guards/  decorators/  dto/
  context.module.ts  context.tokens.ts
ml-service/src/inference/matching/{temporal,plausibility,context_cache}.py
```

### Phase 38b: Re-ID training pipeline
```text
ml-service/src/training/reid/{datasets,samplers,augment,trainer,evaluator,export,training_pipeline}.py  ml-service/configs/reid_osnet.yaml
ml-service/src/core/{base_trainer,base_evaluator,base_preprocessor,base_pipeline}.py (completed)
```

### Phase 39: Fusion training and calibration
```text
ml-service/src/models/classical/fusion/{features,fusion_model,logistic,gbt,calibrator,isotonic,platt,fusion_trainer,artifact_loader}.py  ml-service/scripts/train_fusion.py
```

### Phase 39b: Model registry and artifact integrity
```text
backend/modules/models/
  domain/          entities/{model-version.entity.ts}  value-objects/  events/  interfaces/{model-version-repository.interface.ts}  enums/
  application/     use-cases/{list-models.use-case.ts,activate-model.use-case.ts,rollback-model.use-case.ts}  services/  dto/  mappers/{model-version.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{model-version.repository.ts}  schemas/{model-version.schema.ts}  cache/{models-object-cache.service,models-list-cache.service,models-cache.keys,models-cache.module}.ts  messaging/{publishers/models.publisher.ts,contracts/}  models-queue.module.ts
  presentation/    controllers/{models.controller.ts}  guards/  decorators/  dto/
  models.module.ts  models.tokens.ts
ml-service/src/models/registry/{registry,mlflow_registry,manifest,loader}.py
ml-service/scripts/rebuild_vectors.py
```

### Phase 40: Hard negatives, corroboration and candidate emission
```text
backend/modules/thresholds/
  domain/          entities/{threshold-profile.entity.ts}  value-objects/  events/  interfaces/{threshold-profile-repository.interface.ts}  enums/
  application/     use-cases/{get-thresholds.use-case.ts,upsert-thresholds.use-case.ts}  services/  dto/  mappers/{threshold-profile.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{threshold-profile.repository.ts}  schemas/{threshold-profile.schema.ts}  cache/{thresholds-object-cache.service,thresholds-list-cache.service,thresholds-cache.keys,thresholds-cache.module}.ts  messaging/{publishers/thresholds.publisher.ts,contracts/}  thresholds-queue.module.ts
  presentation/    controllers/{thresholds.controller.ts}  guards/  decorators/  dto/
  thresholds.module.ts  thresholds.tokens.ts
ml-service/src/inference/matching/{hard_negatives,thresholds,corroboration,emitter}.py  ml-service/src/inference/pipeline/stages/{hardneg,corroborate,emit}.py
```

### Phase 40b: ML verification evidence and trail vectors
```text
ml-service/src/inference/matching/{trail_evidence,margin,conflicts}.py  ml-service/src/infrastructure/trail_store.py  ml-service/src/api/routes/{trail,compare}.py
contracts/events/matches.candidate.v1.json (updated)
```

### Phase 41: ML performance and capacity
```text
ml-service/src/inference/perf/{batcher,onnx_export,parity_check,loadtest}.py  ml-service/src/inference/perf/backends/{torch,onnx,tensorrt}_backend.py
```

### Phase 42: Candidates and evidence
```text
backend/modules/candidates/
  domain/          entities/{candidate.entity.ts}  value-objects/  events/  interfaces/{candidate-repository.interface.ts}  enums/
  application/     use-cases/{ingest-candidate.use-case.ts,get-candidate.use-case.ts,list-candidates.use-case.ts}  services/  dto/  mappers/{candidate.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{candidate.repository.ts}  schemas/{candidate.schema.ts}  cache/{candidates-object-cache.service,candidates-list-cache.service,candidates-cache.keys,candidates-cache.module}.ts  messaging/{publishers/candidates.publisher.ts,consumers/,contracts/}  candidates-queue.module.ts
                   websocket/{candidates.gateway,candidates.socket.service,candidates.socket.publisher,candidates.socket.events,candidates.socket.module}.ts
  presentation/    controllers/{candidates.controller.ts}  guards/  decorators/  dto/
  candidates.module.ts  candidates.tokens.ts

backend/modules/evidence/
  domain/          entities/{evidence.entity.ts}  value-objects/  events/  interfaces/{evidence-repository.interface.ts}  enums/
  application/     use-cases/{store-evidence.use-case.ts,get-evidence-url.use-case.ts}  services/  dto/  mappers/{evidence.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{evidence.repository.ts}  schemas/{evidence.schema.ts}  cache/{evidence-object-cache.service,evidence-list-cache.service,evidence-cache.keys,evidence-cache.module}.ts  messaging/{publishers/evidence.publisher.ts,processors/{evidence.processor.ts},contracts/}  evidence-queue.module.ts
  presentation/    controllers/{evidence.controller.ts}  guards/  decorators/  dto/
  evidence.module.ts  evidence.tokens.ts
frontend/src/features/candidates/components/{candidate-table,candidate-card,band-badge,evidence-thumb}.tsx  frontend/src/features/cases/components/sightings-tab.tsx
```

### Phase 42b: Sightings, dwell merging and stored images
```text
backend/modules/sightings/
  domain/          entities/{sighting.entity.ts,sighting-image.entity.ts}  value-objects/  events/  interfaces/{sighting-repository.interface.ts,sighting-image-repository.interface.ts}  enums/
  application/     use-cases/{merge-into-sighting.use-case.ts,get-sighting.use-case.ts,list-sightings.use-case.ts,get-sighting-image-url.use-case.ts}  services/  dto/  mappers/{sighting.mapper.ts,sighting-image.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{sighting.repository.ts,sighting-image.repository.ts}  schemas/{sighting.schema.ts,sighting-image.schema.ts}  cache/{sightings-object-cache.service,sightings-list-cache.service,sightings-cache.keys,sightings-cache.module}.ts  messaging/{publishers/sightings.publisher.ts,processors/{trail-sync.processor.ts},contracts/}  sightings-queue.module.ts
                   websocket/{sightings.gateway,sightings.socket.service,sightings.socket.publisher,sightings.socket.events,sightings.socket.module}.ts
  presentation/    controllers/{sightings.controller.ts}  guards/  decorators/  dto/
  sightings.module.ts  sightings.tokens.ts
frontend/src/features/sightings/components/{sightings-list,sighting-card,sighting-status-badge,image-strip}.tsx
```

### Phase 42c: Verification policy, readiness gate and re-evaluation
```text
backend/modules/verification/
  domain/          entities/{verification-settings.entity.ts}  value-objects/  events/  interfaces/{verification-settings-repository.interface.ts}  enums/
  application/     use-cases/{decide-verification.use-case.ts,reevaluate-trail.use-case.ts,sample-spot-checks.use-case.ts,update-verification-settings.use-case.ts,get-verification-status.use-case.ts}  services/  dto/  mappers/{verification-settings.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{verification-settings.repository.ts}  schemas/{verification-settings.schema.ts}  cache/{verification-object-cache.service,verification-list-cache.service,verification-cache.keys,verification-cache.module}.ts  messaging/{publishers/verification.publisher.ts,contracts/}  verification-queue.module.ts
  presentation/    controllers/{verification.controller.ts}  guards/  decorators/  dto/
  verification.module.ts  verification.tokens.ts
  (application/services/{verification.policy,readiness.gate,auto-pause}.ts)
frontend/src/features/verification/components/{auto-verify-toggle,paused-banner,reason-chips}.tsx
```

### Phase 43: Alerts and notifications
```text
backend/modules/alerts/
  domain/          entities/{notification.entity.ts}  value-objects/  events/  interfaces/{notification-repository.interface.ts}  enums/
  application/     use-cases/{fanout-alert.use-case.ts,list-alerts.use-case.ts,mark-alert-read.use-case.ts,mark-all-alerts-read.use-case.ts}  services/  dto/  mappers/{notification.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{notification.repository.ts}  schemas/{notification.schema.ts}  cache/{alerts-object-cache.service,alerts-list-cache.service,alerts-cache.keys,alerts-cache.module}.ts  messaging/{publishers/alerts.publisher.ts,processors/{fanout.processor.ts},contracts/}  alerts-queue.module.ts
                   websocket/{alerts.gateway,alerts.socket.service,alerts.socket.publisher,alerts.socket.events,alerts.socket.module}.ts
  presentation/    controllers/{alerts.controller.ts}  guards/  decorators/  dto/
  alerts.module.ts  alerts.tokens.ts
  (infrastructure/adapters/{in-app,email}.channel.ts)
frontend/src/app/(dashboard)/alerts/  frontend/src/features/alerts/components/{alert-list,alert-item,notification-bell}.tsx
```

### Phase 44: Watchlist search
```text
backend/modules/search/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{search-by-image.use-case.ts,search-multi-angle.use-case.ts,search-by-case.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{search-object-cache.service,search-list-cache.service,search-cache.keys,search-cache.module}.ts  messaging/{publishers/search.publisher.ts,contracts/}  search-queue.module.ts
  presentation/    controllers/{search.controller.ts}  guards/  decorators/  dto/
  search.module.ts  search.tokens.ts
ml-service/src/prediction/services/match_service.py  ml-service/src/api/routes/match.py
frontend/src/app/(dashboard)/search/  frontend/src/features/search/components/{search-tabs,image-dropzone,search-results,result-card}.tsx
```

### Phase 45: Review and feedback loop
```text
backend/modules/reviews/
  domain/          entities/{review.entity.ts}  value-objects/  events/  interfaces/{review-repository.interface.ts}  enums/
  application/     use-cases/{confirm-sighting.use-case.ts,reject-sighting.use-case.ts,approve-sighting.use-case.ts,claim-review.use-case.ts}  services/  dto/  mappers/{review.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{review.repository.ts}  schemas/{review.schema.ts}  cache/{reviews-object-cache.service,reviews-list-cache.service,reviews-cache.keys,reviews-cache.module}.ts  messaging/{publishers/reviews.publisher.ts,contracts/}  reviews-queue.module.ts
                   websocket/{reviews.gateway,reviews.socket.service,reviews.socket.publisher,reviews.socket.events,reviews.socket.module}.ts
  presentation/    controllers/{reviews.controller.ts}  guards/  decorators/  dto/
  reviews.module.ts  reviews.tokens.ts

backend/modules/feedback/
  domain/          entities/{calibration-label.entity.ts}  value-objects/  events/  interfaces/{calibration-label-repository.interface.ts}  enums/
  application/     use-cases/{process-hard-negative.use-case.ts,process-promotion.use-case.ts}  services/  dto/  mappers/{calibration-label.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{calibration-label.repository.ts}  schemas/{calibration-label.schema.ts}  cache/{feedback-object-cache.service,feedback-list-cache.service,feedback-cache.keys,feedback-cache.module}.ts  messaging/{publishers/feedback.publisher.ts,processors/{feedback.processor.ts},contracts/}  feedback-queue.module.ts
  presentation/    controllers/{feedback.controller.ts}  guards/  decorators/  dto/
  feedback.module.ts  feedback.tokens.ts
frontend/src/app/(dashboard)/review/{page,[candidateId]/page,@modal/(.)[candidateId]/page,@modal/default}.tsx  frontend/src/features/reviews/components/*
```

### Phase 46: Journey reconstruction
```text
backend/modules/journeys/
  domain/          entities/{journey.entity.ts}  value-objects/  events/  interfaces/{journey-repository.interface.ts}  enums/
  application/     use-cases/{compute-journey.use-case.ts,get-journey.use-case.ts}  services/  dto/  mappers/{journey.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{journey.repository.ts}  schemas/{journey.schema.ts}  cache/{journeys-object-cache.service,journeys-list-cache.service,journeys-cache.keys,journeys-cache.module}.ts  messaging/{publishers/journeys.publisher.ts,processors/{journey.processor.ts},contracts/}  journeys-queue.module.ts
                   websocket/{journeys.gateway,journeys.socket.service,journeys.socket.publisher,journeys.socket.events,journeys.socket.module}.ts
  presentation/    controllers/{journeys.controller.ts}  guards/  decorators/  dto/
  journeys.module.ts  journeys.tokens.ts
  (application/services/viterbi.strategy.ts)
frontend/src/app/(dashboard)/tracking/[caseId]/  frontend/src/features/journeys/components/{journey-map,journey-timeline,route-switcher,playback-controls}.tsx
```

### Phase 47: Command Center and target lock
```text
backend/modules/analytics/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{get-overview.use-case.ts,get-priority-cases.use-case.ts,get-action-queue.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{analytics-object-cache.service,analytics-list-cache.service,analytics-cache.keys,analytics-cache.module}.ts  messaging/{publishers/analytics.publisher.ts,contracts/}  analytics-queue.module.ts
  presentation/    controllers/{analytics.controller.ts}  guards/  decorators/  dto/
  analytics.module.ts  analytics.tokens.ts
frontend/src/app/(dashboard)/{page,layout}.tsx  @map|@stats|@actions/{page,loading,error,default}.tsx  frontend/src/features/analytics/components/*  frontend/src/features/reviews/components/target-lock.tsx
```

### Phase 48: API performance
```text
backend/libs/common/pagination/{cursor,keyset.paginator}.ts  backend/libs/common/http/etag.interceptor.ts  backend/libs/infrastructure/database/migrations/00xx-perf-indexes.ts  tests/load/*.js
```

### Phase 49: Web performance and responsiveness
```text
frontend/src/shared/components/virtual-list.tsx  frontend/src/shared/components/map/lazy-map.tsx  hooks/use-prefetch-on-intent.ts  lighthouserc.json
```

### Phase 50: Accessibility, responsive QA and resilient states
```text
frontend/src/shared/components/{view-state,error-boundary,offline-banner,skip-link,live-region}.tsx  messages/en.ts  lib/i18n.ts  playwright.config.ts (desktop, mobile projects)
```

### Phase 51: Realtime resilience and chaos tests
```text
tests/chaos/{scenarios,runner}.ts  infra/grafana/dashboards/slo.json  infra/prometheus/slo-alerts.yml
```

### Phase 51b: ML monitoring and drift detection
```text
ml-service/src/inference/monitoring/{metrics,drift,baseline}.py
backend/modules/models/jobs/model-metrics.job.ts
frontend/src/features/admin/components/{drift-chart,precision-chart,volume-chart}.tsx
```

### Phase 51c: Learning data policy and dataset builder
```text
backend/modules/learning/
  domain/          entities/{training-dataset.entity.ts}  value-objects/  events/  interfaces/{training-dataset-repository.interface.ts}  enums/
  application/     use-cases/{build-dataset.use-case.ts,set-allow-training.use-case.ts,get-learning-summary.use-case.ts}  services/  dto/  mappers/{training-dataset.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{training-dataset.repository.ts}  schemas/{training-dataset.schema.ts}  cache/{learning-object-cache.service,learning-list-cache.service,learning-cache.keys,learning-cache.module}.ts  messaging/{publishers/learning.publisher.ts,processors/{dataset-build.processor.ts},contracts/}  learning-queue.module.ts
  presentation/    controllers/{learning.controller.ts}  guards/  decorators/  dto/
  learning.module.ts  learning.tokens.ts
frontend/src/app/(dashboard)/admin/learning/  frontend/src/features/admin/components/{label-counts,dataset-table,training-permission-toggle}.tsx
```

### Phase 51d: Continuous training with gates
```text
ml-service/src/workers/training/{scheduler,fusion_job,reid_job,gates,gpu_lease}.py
backend/modules/jobs/impl/training-scheduler.job.ts  frontend/src/features/admin/components/training-runs.tsx
```

### Phase 51e: Shadow mode and promotion
```text
ml-service/src/inference/shadow/{runner,recorder}.py
backend/modules/models/{shadow.service,promotion.service,reindex.processor}.ts
frontend/src/features/admin/components/{shadow-chart,promotion-gates,promote-dialog}.tsx
```

### Phase 52: Background jobs and cron
```text
backend/modules/jobs/
  domain/          value-objects/  events/  interfaces/  enums/
  application/     use-cases/{list-jobs.use-case.ts,run-job.use-case.ts}  services/  dto/  mappers/  validators/  interfaces/
  infrastructure/  cache/{jobs-object-cache.service,jobs-list-cache.service,jobs-cache.keys,jobs-cache.module}.ts  messaging/{publishers/jobs.publisher.ts,contracts/}  jobs-queue.module.ts
  presentation/    controllers/{jobs.controller.ts}  guards/  decorators/  dto/
  jobs.module.ts  jobs.tokens.ts
  (job implementations live in backend/apps/worker/src/jobs/*.job.ts)
frontend/src/features/admin/components/jobs-panel.tsx
```

### Phase 53: Evidence, reports and admin
```text
backend/modules/reports/
  domain/          entities/{report.entity.ts}  value-objects/  events/  interfaces/{report-repository.interface.ts}  enums/
  application/     use-cases/{request-report.use-case.ts,get-report.use-case.ts}  services/  dto/  mappers/{report.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{report.repository.ts}  schemas/{report.schema.ts}  cache/{reports-object-cache.service,reports-list-cache.service,reports-cache.keys,reports-cache.module}.ts  messaging/{publishers/reports.publisher.ts,processors/{report.processor.ts},contracts/}  reports-queue.module.ts
  presentation/    controllers/{reports.controller.ts}  guards/  decorators/  dto/
  reports.module.ts  reports.tokens.ts

backend/modules/settings/
  domain/          entities/{system-setting.entity.ts}  value-objects/  events/  interfaces/{system-setting-repository.interface.ts}  enums/
  application/     use-cases/{get-setting.use-case.ts,update-setting.use-case.ts}  services/  dto/  mappers/{system-setting.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{system-setting.repository.ts}  schemas/{system-setting.schema.ts}  cache/{settings-object-cache.service,settings-list-cache.service,settings-cache.keys,settings-cache.module}.ts  messaging/{publishers/settings.publisher.ts,contracts/}  settings-queue.module.ts
  presentation/    controllers/{settings.controller.ts}  guards/  decorators/  dto/
  settings.module.ts  settings.tokens.ts
frontend/src/app/(dashboard)/{evidence,admin/*}/  components/{evidence,admin}/*
```

### Phase 54: Retention and data-protection workflows
```text
backend/modules/compliance/
  domain/          entities/{data-request.entity.ts}  value-objects/  events/  interfaces/{data-request-repository.interface.ts}  enums/
  application/     use-cases/{create-data-request.use-case.ts,update-data-request.use-case.ts,set-legal-hold.use-case.ts,run-retention.use-case.ts}  services/  dto/  mappers/{data-request.mapper.ts}  validators/  interfaces/
  infrastructure/  repositories/{data-request.repository.ts}  schemas/{data-request.schema.ts}  cache/{compliance-object-cache.service,compliance-list-cache.service,compliance-cache.keys,compliance-cache.module}.ts  messaging/{publishers/compliance.publisher.ts,contracts/}  compliance-queue.module.ts
  presentation/    controllers/{compliance.controller.ts}  guards/  decorators/  dto/
  compliance.module.ts  compliance.tokens.ts
frontend/src/app/(dashboard)/admin/compliance/  frontend/src/features/admin/components/{retention-form,data-request-table,access-review-card,legal-hold-toggle}.tsx  docs/COMPLIANCE.md
```

### Phase 55: Backups and disaster recovery
```text
backend/scripts/rebuild-vectors.ts  backend/scripts/ops/backup-check.ts  docs/RECOVERY.md
```

### Phase 56: Security hardening and threat model
```text
docs/THREAT_MODEL.md  backend/libs/common/security/{helmet.config,cors.config,throttle.config}.ts  ml-service/src/core/url_allowlist.py  tests/security/*.spec.ts  .github/workflows/security.yml
```

### Phase 57: Staging deployment and CD
```text
Dockerfile.web  Dockerfile.api  Dockerfile.ml  Dockerfile.ml.cuda  infra/caddy/Caddyfile  infra/coturn/turnserver.conf  .github/workflows/deploy-staging.yml  scripts/smoke.sh
backend/modules/stream/services/ice-servers.service.ts
```

### Phase 58: Face and Re-ID model evaluation
```text
eval/{face,reid,campus}.py  eval/common/{loaders,metrics}.py
```

### Phase 59: System and ablation evaluation
```text
eval/{configs,run_system,ablation,tracking_metrics,stats}.py  eval/replay/replay_tool.py
```

### Phase 60: Full rehearsal, demo and delivery
```text
scripts/rehearsal/{run,steps}.ts  scripts/export-paper-tables.ts  docs/DEMO.md
```
