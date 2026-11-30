# Data Model

Status: target. **MongoDB** is the source of truth, **Pinecone** holds vectors only, **Redis** holds cache, sessions, locks, queues and temporary state (never the only copy of important data). Indexes and TTLs are created only by migrations. All timestamps are UTC.

## Collections (summary)
users, cameras, camera_devices, topology_edges, consent_records, cases, counters, reference_images, candidates, evidence, sightings, sighting_images, reviews, calibration_labels, journeys, notifications (TTL), reports, system_settings, verification_settings, threshold_profiles, model_versions, model_metrics_daily, shadow_reports, training_datasets, training_runs, data_requests, outbox, audit_ledger (append-only), migrations.

## Pinecone
| Index | Dim | Metric | Namespaces | Metadata |
|---|---|---|---|---|
| sentinel-face (and versioned `-v{n}`) | read from the model config, asserted | cosine | `active` (references), `trail` (sightings, per case), `hardneg` (Re-ID only, per case) | caseId, imageId or sightingId, poseBin, quality, modelVersion, embeddingVersion, source |
| sentinel-reid (and versioned) | read from the model config, asserted | cosine | same | same |
All vectors of a case are deleted when the case closes.

## Cache table (what, why, TTL, invalidation)
| Key | Why | TTL | Invalidation |
|---|---|---|---|
| `cache:{module}:{entity}:{id}` | cache-aside reads by id | 30-120 s | module cache listener on events |
| `cache:{module}:list:v{n}:{hash}` | filtered lists | 30-60 s | list cache `invalidateAll()` bumps `cache:{module}:list:ver` |
| `ctx:cameras`, `ctx:topology`, `camloc:{cameraId}` | ML context and location snapshots (Phase 38 `ContextModule` built) | until rebuilt | rebuilt on camera, offset, topology, location events |
| `lastsighting:{caseId}` | last persisted sighting `{cameraId, ts}` for gap-aware plausibility (Phase 38 built) | none | updated on persisted candidate / confirmed sighting |
| `fusion/{version}/` | immutable fusion artifact (`model.joblib`, `calibrator.joblib`, `meta.json`, `report.md`, Phase 39 built) | immutable | admin activation in Mongo `model_versions` |
| `registry/{name}/{version}/` | SHA-256 verified artifact manifest (`manifest.json`, Phase 39b built) | immutable | `MlflowModelRegistry` + Mongo `model_versions` |
| `cache:watchlist` | active case and reference counts | until rebuilt | watchlist sync |
| `cache:analytics:overview` | dashboard counts | 15 s | events |
| `verif:paused`, `verif:overrides` | auto-verification pause state and override window | none | admin action or recovery rule |
| `cand:{eventId}:*` | candidate crops waiting for evidence storage (Phase 40 built) | 30 min | expiry |
| `frame:{cameraId}:{tsMs}` | sampled JPEG frames (quality 85, Phase 35 built) | 600 s | TTL expiry |
| `stats:{cameraId}:{modality}` | Welford running non-match stats `{n, mean, m2}` (Phase 37 built) | none | online Welford update |

## Per-phase entities

### Phase 01: Monorepo and CI pipeline
- None.

### Phase 02: Docker infra (Redis, Kafka) and test-data strategy
- Kafka topics (see list). Redis: none yet.

### Phase 03: MongoDB, Pinecone and Cloudinary adapters
- Mongo: none (a throwaway `healthcheck` collection in tests). Pinecone: indexes `sentinel-face`, `sentinel-reid` (512-d, cosine). Cloudinary: folder `sentinel/`.

### Phase 03b: Migrations and index management
- Mongo: `migrations` (`{ name: string, appliedAt: Date, checksum: string }`, unique index `uq_name` on `{ name: 1 }`). Redis: `lock:migrate` (10-minute TTL).

### Phase 04: NestJS core skeleton
- None.

### Phase 05: Redis cache and BullMQ foundation
- Redis key catalogue (built):
  - `cache:{module}:obj:{id}` — JSON object cache-aside (TTL per use)
  - `cache:{module}:list:ver` — integer version counter for O(1) list invalidation
  - `cache:{module}:list:v{n}:{hash}` — JSON filtered list cache (TTL per use)
  - `lock:{name}` — random UUID token with `PX` TTL (Lua compare-and-delete)
  - `buf:{name}` / `buf:{name}:processing` — Redis hash for write-behind accumulation and crash-safe drain
  - `bull:{queue}:*` — BullMQ internals (`email`, `enroll-reference`, `evidence-store`, `audit-write`, `feedback`, `report-pdf`, `notification-fanout`, `watchlist-sync`, `db-flush`, `cleanup`)

### Phase 05b: Worker app, unit of work and transactional outbox
- Mongo `outbox` (built): `{ messageId, type, destination, payload, state, attempts, nextAttemptAt, claimedBy, claimedAt, sentAt, lastError }`. Indexes: `uq_messageId` (`{ messageId: 1 }` unique), `idx_state_nextAttemptAt` (`{ state: 1, nextAttemptAt: 1 }`), TTL on `sentAt` (`604800` s / 7 days). Redis: queues, `lock:outbox:reclaim`.

### Phase 06: FastAPI skeleton
- None.

### Phase 07: Next.js shell and design system
- Client only: `ui.store` (sidebar, palette).

### Phase 07b: Frontend rendering foundation
- None.

### Phase 08: API and event contracts
- Files: `contracts/openapi.json`, `contracts/events/*.v1.json`.

### Phase 09: Observability baseline
- Prometheus time series (not Mongo).

### Phase 10: Data collection, consent and annotation
- Files: manifest JSON with hashes; annotation JSON lines.

### Phase 11: Offline ML feasibility spike
- CSV and Markdown reports.

### Phase 11b: Experiment tracking and dataset versioning
- MLflow experiments and runs (SQLite file store), artifact volume.

### Phase 12: Registration, email verification and password reset
- Mongo `users`. Redis `verify:{hash}`, `reset:{hash}`, `rl:resend:{emailHash}`.

### Phase 13: Login, access token and refresh token
- Redis `session:{userId}:{sid}`, `sessions:{userId}`, `login:fail:email:{hash}`, `login:fail:ip:{ip}`.

### Phase 14: Session management and reuse detection
- Redis session fields `family`, `prevRefreshHash`, `deviceLabel`.

### Phase 15: Roles, permissions and four-eyes guard
- Mongo `users.role`, `users.status`. Redis optional `cache:rbac:role:{role}`.

### Phase 16: OAuth sign-in (Google and GitHub)
- Mongo `users.providers[]`. Redis `oauthstate:{state}`, `oauthcode:{code}`.

### Phase 17: Frontend auth and protected routes
- Client: `auth.store` (token in memory, user, permissions).

### Phase 18: Step-up authentication and profile (built)
- Redis `stepup:{sid}` (TTL 300 s), `otp:{userId}` (`{ hash, attempts }`, TTL 300 s, max 5 attempts), `otp:cooldown:{userId}` (TTL 60 s), `otp:send:{userId}` (TTL 900 s, max 3). Mongo `users` (`name`, `passwordHash`).

### Phase 19: Audit ledger (hash chain) (built)
- Mongo `audit_ledger` (append-only, no update/delete in `IAuditRepository`): `{ seq, type, actorId?, subjectType?, subjectId?, payload, ts, prevHash, hash, hashVersion }`. Indexes: `uq_seq` (`{ seq: 1 }` unique), `idx_type_ts`, `idx_actor_ts`, `idx_subject_ts`. Migration: `20261128-1900-create-audit-ledger-indexes`. Redis: `audit-write` queue only.

### Phase 20: Camera entity and CRUD (built)
- Mongo `cameras`: `type` (`cctv`|`mobile`), `name` (unique), `location` GeoJSON `Point` (`[lng, lat]`, `2dsphere` index), `heading` (`0-359`), `fovDeg` (`10-360`), `rangeM` (`5-300`), `rtspUrlEncrypted` (AES-256-GCM `iv.tag.cipher` base64), `deviceId?`, `clockOffsetMs`, `status`, `lastHeartbeatAt?`, `createdBy`, `deletedAt`. Migration: `20261128-2000-create-cameras-indexes`. Redis: `cache:cameras:obj:{id}` and `cache:cameras:list:*` (60 s TTL).

### Phase 21: Mobile registration and admin approval (built)
- Mongo `camera_devices`: `ownerId` (indexed), `name`, `fingerprint`, `userAgent`, `approvalStatus` (`pending`|`approved`|`rejected`|`revoked`, indexed), `approvedBy?`, `approvedAt?`, `cameraId?`, `deletedAt`. Index: `{ ownerId: 1, approvalStatus: 1 }`. Migration: `20261128-2100-create-camera-devices-indexes`. Redis: operator session revocation on `revoke`.

### Phase 22: Socket gateway
- Redis: Socket.IO adapter keys.

### Phase 23: MediaMTX infra and path provisioning
- Mongo `cameras.streamPaths`. MediaMTX runtime paths.

### Phase 24: CCTV ingest and live preview
- Stateless JWT view tokens.

### Phase 25: Mobile WebRTC publishing
- Stateless JWT publish tokens.

### Phase 26: Mobile resilience
- Client preferences only (data saver) in localStorage.

### Phase 27: Heartbeat and camera status
- Redis `hb:{cameraId}`, `buf:camera:lastHeartbeat`, `ctx:cameras`. Mongo `cameras.status`, `lastHeartbeatAt`.

### Phase 28: Clock synchronisation
- Mongo `cameras.clockOffsetMs`, `clockSamples`, `clockOffsetSource`. Redis `ctx:cameras`.

### Phase 29: Cameras page, map and topology
- Mongo `topology_edges`. Redis `cache:topology:*`, `ctx:topology`.

### Phase 30: Case entity and CRUD
- Mongo `cases`, `counters`. Redis `cache:cases:*`.

### Phase 31: Reference photo upload and storage
- Mongo `reference_images`. Cloudinary `sentinel/cases/{caseId}/references`. Redis `cache:references:*`.

### Phase 32: Camera consent and purpose registry
- Mongo `consent_records`. Redis `cache:consent:*`.

### Phase 33: ML detection and quality gate service
- Files: gate config YAML. No database.

### Phase 34: Embeddings and enrollment
- Pinecone: vectors `{referenceId}:{face|reid}` in namespace `active`. Mongo `reference_images` enrollment fields. Redis `cache:watchlist`.

### Phase 35: Frame sampler and Kafka
- Redis `frame:{cameraId}:{ts}` (TTL 600 s).

### Phase 36: Detection, tracking and the consumer
- Redis `evt:{eventId}`. In-process only: `TrackState`.

### Phase 37: Matcher, pose weighting and per-camera normalisation
- Redis `stats:{cameraId}:{modality}`. Pinecone queries only.

### Phase 38: Temporal consistency and camera plausibility
- Redis `ctx:cameras`, `ctx:topology`, `lastsighting:{caseId}`.

### Phase 38b: Re-ID training pipeline
- Files: datasets, checkpoints, artifact folder. MLflow runs.

### Phase 39: Fusion training and calibration
- Artifact folder `fusion/{version}/`. Mongo `model_versions` (pending).

### Phase 39b: Model registry and artifact integrity
- Mongo `model_versions`. Pinecone versioned indexes. MLflow registry.

### Phase 40: Hard negatives, corroboration and candidate emission
- Mongo `threshold_profiles`. Redis `cand:{eventId}:*` (30 min), `hardneg:invalidate`. Pinecone `hardneg` namespace.

### Phase 40b: ML verification evidence and trail vectors (built)
- Pinecone: namespace `trail` (`{sightingId}:{modality}` records with `caseId`, `sightingId`, `cameraId`, `ts`, `embeddingVersion`). Redis: recent sightings cache (`lastsighting:{caseId}`).

### Phase 41: ML performance and capacity
- Files: exported models and benchmark CSVs.

### Phase 42: Candidates and evidence (built)
- Mongo `candidates` (`eventId` unique, `location` snapshot, `tsUtc`, `evidenceStatus`, `verification`), `evidence` (`candidateId`, `caseId`, `kind`, `publicId`, `sha256`, `ledgerSeq`). Redis `evt:{eventId}`, `lastsighting:{caseId}`, `cache:candidates:*`. Cloudinary authenticated evidence assets.

### Phase 42b: Sightings, dwell merging and stored images (built)
- Mongo `sightings` (`firstSeenUtc`, `lastSeenUtc`, `location` snapshot, `frameCount`, `candidateCount`, `status`), `sighting_images` (`sightingId`, `kind` `face|body|context|thumb`, `publicId`, `sha256`, `ledgerSeq`). Cloudinary sighting assets (160 px thumbnails). Pinecone `trail`. Redis `camloc:{cameraId}`, `cache:sightings:*`.

### Phase 42c: Verification policy, readiness gate and re-evaluation (built)
- Mongo `verification_settings` (singleton); `cases.autoVerify`, `cameras.autoVerifyEnabled`, decision record in `sightings.decision`. Redis `verif:paused`, `verif:overrides`, `verif:trail-debounce:*`.

### Phase 43: Alerts and notifications (built)
- Mongo `notifications` (180d TTL index, `{ userId: 1, readAt: 1, createdAt: -1 }`, `severity`, `actionRequired`, `sightingId`, `reasons`). Redis `mailthrottle:{caseId}:{userId}` (600s), `cache:alerts:unread:{userId}` (30s).

### Phase 44: Watchlist search
- None persisted (audit entries only).

### Phase 45: Review and feedback loop (built)
- Mongo `reviews`, `calibration_labels`, `reference_images` (promoted). Redis `reviewclaim:{id}` (120 s). Pinecone `hardneg`.

### Phase 46: Journey reconstruction (built)
- Mongo `journeys` (`caseId` unique, `best`, `alternatives`, `tentative`, day `segments`). Redis `cache:journeys:*`, delayed job `journey-{caseId}`.

### Phase 47: Command Center and target lock
- Redis `cache:analytics:overview` (TTL 15 s).

### Phase 48: API performance (built)
- Migration `20261129-1000-perf-indexes`: compound keyset/filter indexes on `candidates` (`{ status: 1, band: -1, ts: -1, _id: -1 }`, `{ deletedAt: 1, ts: -1, _id: -1 }`, `{ caseId: 1, deletedAt: 1, ts: -1, _id: -1 }`, `{ evidenceStatus: 1, deletedAt: 1 }`), `notifications` (`{ userId: 1, createdAt: -1, _id: -1 }`, `{ deletedAt: 1, createdAt: -1 }`), `audit_ledger` (`{ ts: -1, seq: -1 }`), `cases` (`{ status: 1, deletedAt: 1, priority: 1, updatedAt: -1, _id: -1 }`), `sightings` (`{ status: 1, deletedAt: 1, lastSeenAt: -1, _id: -1 }`, `{ caseId: 1, deletedAt: 1, lastSeenAt: -1, _id: -1 }`), `cameras` (`{ deletedAt: 1, status: 1, _id: -1 }`), and `camera_devices` (`{ status: 1, deletedAt: 1 }`).

### Phase 49: Web performance and responsiveness
- None.

### Phase 50: Accessibility, responsive QA and resilient states
- None.

### Phase 51: Realtime resilience and chaos tests
- None.

### Phase 51b: ML monitoring and drift detection (built)
- Mongo `model_metrics_daily` (`{ date: 1, modelVersion: 1, cameraId: 1 }` unique via `20261130-0100-create-model-metrics-daily`) and `retraining_tasks` (`{ status: 1, createdAt: -1 }`). Redis `ml:baseline:{cameraId}:{modality}` & `ml:window:{cameraId}:{modality}`.

### Phase 51c: Learning data policy and dataset builder (built)
- Mongo `training_datasets` (`{ version: 1 }` unique, `{ expiresAt: 1 }` via `20261130-0200-create-learning-indexes`); `cases.allowTraining` (default `false`), `cases.trainingConsentRef`, `cases.trainingWithdrawnAt`; `calibration_labels.source` & `calibration_labels.quality`.

### Phase 51d: Continuous training with gates
- Mongo `training_runs`. MLflow runs. Redis `lock:gpu:training`.

### Phase 51e: Shadow mode and promotion (built)
- Mongo `shadow_reports` (`{ date: 1, candidateVersion: 1 }` unique via `20261130-0300-create-shadow-reports`). Redis `ACTIVE_VECTOR_INDEX` / `PREVIOUS_VECTOR_INDEX` & `models:changed` pub/sub.

### Phase 52: Background jobs and cron
- Redis `jobstatus:{name}`, `buf:*`.

### Phase 53: Evidence, reports and admin (built)
- Mongo `reports` (`caseId`, `status`, `publicId`, `sha256`, `requestedBy`), `system_settings` (`key` unique, `value`, `updatedBy`). Cloudinary report PDFs.

### Phase 54: Retention and data-protection workflows (built)
- Mongo `data_requests` (`type`: `'access'|'erasure'`, `subjectRef`, `status`, `handledBy`, `notes`; `{ status: 1, createdAt: -1 }` via `20261130-0400-create-data-requests`); `cases.legalHold`, `cases.closedAt`.

### Phase 55: Backups and disaster recovery
- None new.

### Phase 56: Security hardening and threat model
- Redis throttler keys.

### Phase 57: Staging deployment and CD
- None.

### Phase 58: Face and Re-ID model evaluation
- Result rows in MLflow and `TESTING.md`.

### Phase 59: System and ablation evaluation
- Result CSVs.

### Phase 60: Full rehearsal, demo and delivery
- None.
