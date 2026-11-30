# API

Status: planned. Base path `/api/v1`. Roles: super_admin, investigator, reviewer, viewer, mobile_operator. Response envelope `{ data, error, meta }`. Every route validates input with DTOs, is authorised by permissions (deny by default) and appears in the generated OpenAPI contract. Add for each built route: auth, permissions, query, body, response, status codes, errors, cursor pagination, rate limit.

## Routes, sockets and endpoints per phase

### Phase 01: Monorepo and CI pipeline
- API: `GET /api/v1/health`. ML: `GET /health`. Web: `/` (plain page).

### Phase 02: Docker infra (Redis, Kafka) and test-data strategy
- None (infrastructure). Kafka topics: frames.raw, detections.person, tracks.updated, matches.candidate, candidates.emitted, camera.events, audit.events and three DLQs.

### Phase 03: MongoDB, Pinecone and Cloudinary adapters
- None new (status exposed to health in Phase 04).

### Phase 03b: Migrations and index management
- None. CLI: `migrate:up`, `migrate:down`, `migrate:status`, `migrate:drift`.

### Phase 04: NestJS core skeleton (built)
- `GET /api/v1/health`: public liveness probe (`{ data: { status: 'ok', service: 'api', time }, error: null, meta: { requestId } }`).
- `GET /api/v1/health/ready`: public readiness probe aggregating Mongo, Redis, Kafka, Pinecone, Cloudinary (cached 2s; returns 503 `HEALTH_NOT_READY` on failure).
- `GET /api/docs` & `GET /api/docs-json`: Swagger UI & OpenAPI JSON (non-production only, bearer auth scheme).

### Phase 05: Redis cache and BullMQ foundation
- None.

### Phase 05b: Worker app, unit of work and transactional outbox
- None. Process: `worker:start`.

### Phase 06: FastAPI skeleton (built)
- `GET /health`: public liveness probe (`{ status: 'ok', service: 'ml' }`).
- `GET /ready`: public readiness probe (checks Redis ping, Kafka metadata, Pinecone `describe_index`; returns 503 `HEALTH_NOT_READY` on failure).
- `GET /models`: service-token protected (`x-service-token`, constant-time `hmac.compare_digest`), lists registered models (`name`, `version`, `device`, `loaded`).

### Phase 07: Next.js shell and design system
- Web stubs: `/`, `/cases`, `/cases/new`, `/cases/[id]`, `/search`, `/review`, `/review/[candidateId]`, `/tracking/[caseId]`, `/cameras`, `/cameras/[id]`, `/cameras/topology`, `/alerts`, `/evidence`, `/admin/*`, `/profile`, auth pages, `/mobile/*`.

### Phase 07b: Frontend rendering foundation
- Web: `/admin/system` with slot `@system`.

### Phase 08: API and event contracts (built)
- None (no new HTTP routes). Exports `contracts/openapi.json` via `pnpm contracts:export` and generates `frontend/src/infrastructure/api/generated/schema.d.ts` + `frontend/src/lib/api/http.ts` via `pnpm contracts:gen` with CI drift enforcement.

### Phase 09: Observability baseline
- API and ML: `GET /metrics` (internal network only).

### Phase 10: Data collection, consent and annotation
- None.

### Phase 11: Offline ML feasibility spike
- None.

### Phase 11b: Experiment tracking and dataset versioning
- MLflow UI (internal only).

### Phase 12: Registration, email verification and password reset (built)
- `POST /api/v1/auth/register` (`202` uniform response regardless of existing email; creates `pending` user, stores `verify:{sha256(token)}` in Redis for 24h, enqueues `email` job).
- `POST /api/v1/auth/verify-email` (`200`, single-use token, activates user & deletes key).
- `POST /api/v1/auth/resend-verification` (`202`, Redis rate limit `rl:resend:{emailHash}` max 3/hour -> `429`).
- `POST /api/v1/auth/forgot-password` (`202` uniform response; stores `reset:{sha256(token)}` in Redis for 30m, enqueues `email` job).
- `POST /api/v1/auth/reset-password` (`200`, validates `PasswordPolicy`, updates `argon2id` hash, deletes single-use key).
- Queue: `email` (`EmailProcessor` -> `IMailer` / `BrevoAdapter`).

### Phase 13: Login, access token and refresh token (built)
- `POST /api/v1/auth/login` (`200`, constant-time dummy argon2id verify, 5-failure/15m Redis throttle, returns `{ accessToken, expiresIn, user }`, sets `sv_rt` `HttpOnly; SameSite=Lax; Path=/api/v1/auth` cookie).
- `POST /api/v1/auth/refresh` (`200`, rotates `sv_rt` refresh token and issues new access JWT).
- `POST /api/v1/auth/logout` (`200`, Bearer-protected, deletes Redis session & clears `sv_rt` cookie).
- `GET /api/v1/auth/me` (`200`, Bearer-protected, returns `UserDto` without hashes).

### Phase 14: Session management and reuse detection (built)
- `GET /api/v1/auth/sessions` (`200`, Bearer-protected, returns `SessionDto[]` with `deviceLabel`, `ip`, `createdAt`, `lastUsedAt`, `current`).
- `DELETE /api/v1/auth/sessions/:sid` (`200`, owner-only, revokes one session).
- `DELETE /api/v1/auth/sessions` (`200`, revokes all except current unless `?includeCurrent=true`).

### Phase 15: Roles, permissions and four-eyes guard (built)
- `GET /api/v1/auth/permissions`: Bearer-protected (all 5 roles), returns `{ role, permissions }`.
- `GET /api/v1/users`, `GET /api/v1/users/:id`, `PATCH /api/v1/users/:id/role`, `PATCH /api/v1/users/:id/status`, `DELETE /api/v1/users/:id` (soft delete): `super_admin` + `users:manage` only; self-demotion/self-disable and last-`super_admin` removal blocked.
- CLI: `pnpm --filter backend create-admin`.

### Phase 16: OAuth sign-in (Google and GitHub) (built)
- `GET /api/v1/auth/google`, `GET /api/v1/auth/google/callback`: Google OAuth 2.0 (`openid email profile` scopes) with 5-minute Redis `oauthstate:{state}` validation.
- `GET /api/v1/auth/github`, `GET /api/v1/auth/github/callback`: GitHub OAuth (`read:user user:email` scopes) requiring a primary verified email.
- `POST /api/v1/auth/oauth/exchange`: swaps single-use 60-second `oauthcode:{code}` for `{ accessToken, expiresIn, user }` (no tokens ever appear in URLs).

### Phase 17: Frontend auth and protected routes
- Web: `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`, `/oauth/callback`, `/403`.

### Phase 18: Step-up authentication and profile (built)
- `POST /api/v1/auth/step-up`: verifies `password` or 6-digit `otp`, sets `stepup:{sid}` in Redis for 300 s (`{ verified: true, expiresIn: 300 }`).
- `POST /api/v1/auth/step-up/otp`: generates CSPRNG 6-digit OTP (`sha256` stored in `otp:{userId}` for 5 min, max 5 attempts), enforces 60 s cooldown + 3 sends / 15 min, enqueues `step-up-otp` email.
- `@RequireStepUp()` + `StepUpGuard` (`403 AUTH_STEP_UP_REQUIRED` when `stepup:{sid}` missing) applied to `PATCH /api/v1/users/:id/role`, `PATCH /api/v1/users/:id/status`, `DELETE /api/v1/users/:id`, and `POST /api/v1/users/me/password`.
- `PATCH /api/v1/users/me` (`UpdateProfileDto`), `POST /api/v1/users/me/password` (`ChangePasswordDto`, revokes other sessions while keeping current `sid`). Web: `/profile`.

### Phase 19: Audit ledger (hash chain) (built)
- `GET /api/v1/admin/audit`: Bearer + `super_admin` + `audit:read`; filters by `type`, `actorId`, `subjectType`, `subjectId`, `from`, `to`, `limit`, `offset`.
- `GET /api/v1/admin/audit/verify`: Bearer + `super_admin` + `audit:read`; optional `fromSeq`, `toSeq`; streams entries and returns `{ ok, checked, firstBadSeq?, reason? }`.
- Queue: `audit-write` (serialized `concurrency: 1` in `worker` via `AuditQueueModule` -> `AuditProcessor`).

### Phase 20: Camera entity and CRUD (built)
- `GET /api/v1/cameras/map`: `cameras:read`; Redis-cached (`cache:cameras:list:*`, 60 s TTL) lightweight map list.
- `GET /api/v1/cameras`: `cameras:read`; filters `type`, `status`, `bbox` (`minLng,minLat,maxLng,maxLat`), cursor pagination (`cursor`, `limit`).
- `GET /api/v1/cameras/:id`: `cameras:read`; Redis-cached (`cache:cameras:obj:{id}`, 60 s TTL); never returns RTSP URLs.
- `POST /api/v1/cameras`, `PATCH /api/v1/cameras/:id`, `DELETE /api/v1/cameras/:id` (soft delete): `cameras:manage` (`super_admin`, `investigator`); invalidates caches and records audit entries.
- `POST /api/v1/cameras/:id/reveal-rtsp`: `super_admin` + `cameras:manage` + `@RequireStepUp()`; decrypts `rtspUrlEncrypted` and records `camera.rtsp.revealed`.

### Phase 21: Mobile registration and admin approval (built)
- `POST /api/v1/auth/mobile/register` (`202`, forces `role: mobile_operator`, pending until verified) and `POST /api/v1/auth/mobile/login` (`200`, issues `aud: 'mobile'` JWT with 1-session limit).
- `POST /api/v1/devices/register` (`@Audience('mobile')`, `stream:publish`, rejects second active/pending device with `409 DEVICE_ALREADY_ACTIVE`) and `GET /api/v1/devices/mine` (`@Audience('mobile')`).
- `GET /api/v1/devices` (`@Audience('web')`, `devices:approve`), `PATCH /api/v1/devices/:id/{approve,reject,revoke}` (`BaseDeviceCommand`: approve creates linked mobile `Camera`, revoke ends operator sessions, all audited).
- Web: `/mobile/register`, `/mobile/login`, `/mobile/device`, and `/cameras` Devices tab.

### Phase 22: Socket gateway
- Socket namespace `/realtime`. Server events: `candidate.created`, `candidate.updated`, `camera.status`, `camera.sighting`, `journey.updated`, `alert.new`, `review.completed`, `device.pending`, `device.updated`, `case.updated`, `reference.updated`.

### Phase 23: MediaMTX infra and path provisioning
- API: `POST /internal/mediamtx/auth`. MediaMTX: RTSP 8554, WHIP/WHEP 8889, control API internal.

### Phase 24: CCTV ingest and live preview
- API: `POST /cameras/:id/view-token`. Web: preview inside `/cameras/[id]`.

### Phase 25: Mobile WebRTC publishing
- API: `POST /devices/:id/publish-token`, `PATCH /cameras/:id/location`. Web: `/mobile/stream`.

### Phase 26: Mobile resilience
- Web: static `manifest.webmanifest`, `sw.js`.

### Phase 27: Heartbeat and camera status
- API: `POST /cameras/:id/heartbeat`. Socket: `camera.status`. Kafka: `camera.events`.

### Phase 28: Clock synchronisation
- API: `POST /time/sync`, `PATCH /cameras/:id/clock-offset`.

### Phase 29: Cameras page, map and topology
- API: `GET/POST /topology/edges`, `PATCH/DELETE /topology/edges/:id`. Web: `/cameras`, `/cameras/[id]` (intercepted by `@modal`).

### Phase 30: Case entity and CRUD
- API: `GET/POST /cases`, `GET/PATCH/DELETE /cases/:id`, `PATCH /cases/:id/status`. Web: `/cases`, `/cases/new`, `/cases/[id]/(overview|references|sightings|journey|activity)`.

- API: `POST /cases/:id/activate`, `POST /cases/:id/close`, `PATCH /cases/:id/reopen`.

### Phase 31: Reference photo upload and storage
- API: `POST/GET /cases/:id/references`, `DELETE /cases/:id/references/:refId`.

- API: `POST /cases/:id/references/check` (multipart, in memory, nothing stored). ML: `POST /enroll/check`.

### Phase 32: Camera consent and purpose registry
- API: `GET/POST /cameras/:id/consent`, `PATCH /cameras/:id/consent/revoke`, `GET /internal/cameras/active`.

### Phase 33: ML detection and quality gate service
- ML: `POST /detect`, `POST /quality`.

### Phase 34: Embeddings and enrollment
- ML: `POST /embed/face`, `/embed/reid`, `/enroll`. Queue: `enroll-reference`, `watchlist-sync`. Socket: `reference.updated`.

- ML: `POST /enroll/check` (check only).

### Phase 35: Frame sampler and Kafka
- API: `GET /internal/cameras/active` (consumed). Kafka: produces `frames.raw`.

### Phase 36: Detection, tracking and the consumer
- Kafka: consumes `frames.raw`; produces `tracks.updated`, `*.dlq`.

### Phase 37: Matcher, pose weighting and per-camera normalisation
- None new.

### Phase 38: Temporal consistency and camera plausibility
- API: `GET /internal/context`.

### Phase 38b: Re-ID training pipeline
- CLI: `python -m app.reid.train --config ...`.

### Phase 39: Fusion training and calibration
- ML: `POST /fuse`.

### Phase 39b: Model registry and artifact integrity
- API: `GET /admin/models`, `POST /admin/models/:name/:version/activate`, `POST /admin/models/:name/rollback`. Redis channel `models:changed`.

### Phase 40: Hard negatives, corroboration and candidate emission
- API: `GET /internal/thresholds`. Kafka: produces `matches.candidate`.

### Phase 40b: ML verification evidence and trail vectors (built)
- ML: `POST /trail/upsert`, `DELETE /trail`, `POST /compare` (service-token protected). Kafka: `matches.candidate` gains an optional `verification` block (`runnerUpMargin`, `framesAboveThreshold`, `conflicts`, `trail`, `quality`).

### Phase 41: ML performance and capacity
- None.

### Phase 42: Candidates and evidence (built)
- API: `GET /candidates` (filters `caseId`, `band`, `status`, `cursor`, `limit`), `GET /candidates/:id`, `GET /evidence/:id/signed-url` (300 s TTL, audited). Kafka: consumes `matches.candidate`, produces `candidates.emitted`. Queue: `evidence-store`.

### Phase 42b: Sightings, dwell merging and stored images (built)
- API: `GET /cases/:id/sightings`, `GET /sightings/:id`, `GET /sightings/:id/images/:imageId/signed-url` (300 s TTL, audited). Queue: `trail-sync`. Event: `sighting.changed`.

### Phase 42c: Verification policy, readiness gate and re-evaluation (built)
- API: `GET/PATCH /admin/verification/settings`, `GET /verification/status`, `GET /sightings/spot-checks`, `PATCH /cases/:id/auto-verify`, `PATCH /cameras/:id/auto-verify`. Socket: `sighting.trail.changed`.

### Phase 43: Alerts and notifications (built)
- API: `GET /alerts`, `PATCH /alerts/:id/read`, `PATCH /alerts/read-all`. Queue: `notification-fanout`. Socket: `alert.new`, `candidate.created`, `camera.sighting`. Web: `/alerts`.

### Phase 44: Watchlist search (built)
- API: `POST /search/by-image`, `POST /search/multi-angle`, `POST /search/by-case` (`search:run`, audited without image). ML: `POST /match` (in-memory only, up to 5 images). Web: `/search`.

### Phase 45: Review and feedback loop (built)
- API: `POST /candidates/:id/{confirm,reject,approve,claim}`, `POST /sightings/:id/{confirm,reject,approve}`, `GET /sightings/needs-human`, `POST /compare`. Queue: `feedback`. Socket: `candidate.updated`, `review.completed`. Web: `/review`, `/review/[candidateId]` (with `@modal` intercepting quick view).

- API: `POST /sightings/:id/{confirm,reject,approve}`, `GET /sightings/needs-human`, `GET /sightings/spot-checks`, `POST /compare` (proxy to ML). Candidate decision routes remain for candidates that are not yet merged.

### Phase 46: Journey reconstruction (built)
- API: `GET /cases/:id/journey`. Socket: `journey.updated`. Web: `/tracking/[caseId]`.

### Phase 47: Command Center and target lock (built)
- API: `GET /analytics/overview`, `GET /cases/priority`, `GET /actions/queue`. Web: `/` with slots `@map`, `@stats`, `@actions`.

### Phase 48: API performance (built)
- All list routes enforce keyset `cursor` and clamped `limit` (`MAX_PAGE_SIZE = 100`, `DEFAULT_PAGE_SIZE = 20`); `ETagInterceptor` adds weak `ETag` (`W/"<count>-<maxUpdatedAt>"`) and `304 Not Modified` handling for `GET` endpoints.

### Phase 49: Web performance and responsiveness
- None.

### Phase 50: Accessibility, responsive QA and resilient states
- Web: error, not-found, forbidden pages.

### Phase 51: Realtime resilience and chaos tests
- None.

### Phase 51b: ML monitoring and drift detection
- API: `GET /admin/models/metrics`. Web: Monitoring tab on `/admin/models`.

### Phase 51c: Learning data policy and dataset builder (built)
- API: `GET /admin/learning/summary`, `POST /admin/learning/datasets` (`@RequireStepUp`), `PATCH /cases/:id/allow-training` (`@RequireStepUp`). Web: `/admin/learning`.

### Phase 51d: Continuous training with gates
- API: `GET /admin/training/runs`. ML: CLI jobs.

### Phase 51e: Shadow mode and promotion (built)
- API: `GET /admin/models/shadow`, `POST /admin/models/:name/:version/promote` (`@RequireStepUp`), `POST /admin/models/:name/:version/reject` (`@RequireStepUp`).

### Phase 52: Background jobs and cron (built)
- API: `GET /admin/jobs`, `POST /admin/jobs/:name/run` (`super_admin`). Web: `/admin/jobs`.

### Phase 53: Evidence, reports and admin (built)
- API: `GET /evidence`, `POST /evidence/:id/verify`, `POST /reports/case/:id`, `GET /reports/:id`, `GET/PATCH /admin/thresholds`, `GET/PATCH /admin/settings`. Web: `/evidence`, `/admin/{users,audit,thresholds,models,settings}`.

### Phase 54: Retention and data-protection workflows (built)
- API: `GET/POST /admin/data-requests`, `PATCH /admin/data-requests/:id` (`@RequireStepUp`), `PATCH /cases/:id/legal-hold` (`@RequireStepUp`), `GET /admin/compliance/access-review`. Web: `/admin/compliance`.

### Phase 55: Backups and disaster recovery
- API: backup status within `GET /health/ready` details (admin).

### Phase 56: Security hardening and threat model
- None new.

### Phase 57: Staging deployment and CD
- API: `GET /stream/ice-servers`.

### Phase 58: Face and Re-ID model evaluation
- CLI: `python eval/face.py`, `python eval/reid.py`.

### Phase 59: System and ablation evaluation
- CLI: `python eval/run_system.py`.

### Phase 60: Full rehearsal, demo and delivery
- CLI: `scripts/rehearsal/run.ts` (rehearsal runner), `scripts/export-paper-tables.mjs` (`pnpm export-tables` ? `docs/paper-tables.json`).
- Internal (Phase 38 built): `GET /api/v1/internal/context` (`x-service-token` -> `{ cameras, topology }`).
- Models (Phase 39b built): `GET /api/v1/models`, `GET /api/v1/admin/models`, `POST /api/v1/admin/models/:name/:version/activate` (`@RequireStepUp`), `POST /api/v1/admin/models/:name/rollback` (`@RequireStepUp`), ML `POST /internal/models/reload`.

