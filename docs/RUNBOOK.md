# Runbook

## Start and stop
```
pnpm infra:up      # Start local Redis and Kafka containers and wait for healthy
docker compose -f infra/docker-compose.yml --profile observability up -d  # Start Prometheus (9090), Grafana (3002), OTel Collector (4318)
docker compose -f infra/docker-compose.yml --profile mlflow up -d         # Start internal MLflow server (port 5000 exposed on sentinel-net only; use SSH tunnel for UI)
# Backup MLflow tooling store & artifacts:
# docker run --rm -v sentinelvision_mlflow_data:/data -v $(pwd)/backups:/backup alpine tar czf /backup/mlflow-$(date +%F).tar.gz -C /data .
pnpm infra:topics  # Idempotently provision all Kafka topics and DLQs
pnpm infra:down    # Stop local Redis and Kafka containers (preserves volumes)
pnpm infra:reset   # Stop containers and wipe volumes (requires typing "RESET")
pnpm --filter backend worker:dev          # Start worker app in watch mode (no HTTP port)
pnpm --filter backend worker:start        # Start compiled worker app (hosts OutboxRelay & processors)
pnpm --filter backend migrate:up          # Acquire lock:migrate and apply pending migrations
pnpm --filter backend migrate:status      # Show applied vs pending migrations
pnpm --filter backend migrate:drift       # Compare Mongoose schema indexes with live DB
pnpm --filter backend migrate:down        # Revert the latest migration (or pass step count)
pnpm --filter backend create-admin        # Interactive CLI to create the first verified active super_admin (no default accounts)
# Phase 01 individual app start commands:
pnpm --filter frontend dev                  # http://localhost:3000
pnpm --filter backend start:dev             # http://localhost:4000/api/v1/health
pnpm --filter backend start:worker:dev      # NestJS worker context
ml-service\.venv\Scripts\python.exe -m uvicorn src.app:app --host 127.0.0.1 --port 8000   # http://127.0.0.1:8000/health
ml-service\.venv\Scripts\python.exe -m src.workers.sampler                               # Sampler worker (Prometheus :9108)
docker compose -f infra/docker-compose.yml --profile apps up -d sampler                  # Docker sampler service
# Or start api + frontend together:
pnpm dev
```

## Health
API `GET /api/v1/health` (liveness) and `GET /api/v1/health/ready` (Mongo, Redis, Kafka, Pinecone, Cloudinary; cached 2s, 503 if degraded); Swagger `/api/docs` (non-production); ML `GET /ready` and `GET /models`; Grafana dashboards; Bull Board (admin); outbox metrics (pending count and age of oldest pending message).

## Common problems
| Symptom | Check | Fix |
|---|---|---|
| Camera offline | `hb:{id}`, MediaMTX path, publish token | restart stream; re-issue token |
| No candidates | active fusion artifact, consent, Kafka lag, namespace `active` | activate artifact; fix consent; restart consumer |
| Auto-verification paused | verification status reason (readiness gate) | fix the cause (drift, stale model, precision bound); admin resumes |
| Many needs-human items | reason codes, camera warm-up, threshold profile | review settings; check camera stats |
| Events not reaching consumers | outbox pending age, relay logs, DLQ | restart worker; fix failing destination; replay |
| Duplicate alerts | `evt:` keys, mail throttle | check eventId generation |
| Enrollment stuck | `enroll-reference` failed jobs | retry; check ML and Pinecone |
| Model load refused | artifact hash | re-register artifact; never bypass |
| Training skipped | training run reason | check gold label counts and training permission |
| Login loop | cookie domain, rewrite config, session in Redis | check COOKIE_DOMAIN and proxy |
| Audit verify fails | `GET /api/v1/admin/audit/verify` (`firstBadSeq`, `reason`) | preserve evidence, investigate DB access around `firstBadSeq`; never edit or delete `audit_ledger` rows |
| Migration blocked | `lock:migrate` | wait or release after confirming no run |

## Operations
- Queues: Bull Board; never clear `audit-write` without checking pending entries.
- Models: activate, promote or roll back from the admin Models page (step-up). Re-ID promotion reindexes; keep the old index until proven.
- Backups: Atlas snapshots with restore drills; Pinecone rebuild from Mongo plus Cloudinary (`rebuild-vectors`).
- Test camera: loop a real video to RTSP with ffmpeg (see MediaMTX section below).

## MediaMTX streaming & test RTSP loop
- Start MediaMTX: `docker compose -f infra/docker-compose.yml up -d mediamtx`
- Ports: RTSP `8554`, WebRTC HTTP/WHIP/WHEP `8889`, WebRTC UDP `8189`, Control API `9997` (`sentinel-net` internal only; not exposed on host).
- Loop a real video to a test RTSP path:
  ```bash
  ffmpeg -re -stream_loop -1 -i real.mp4 -c copy -f rtsp rtsp://localhost:8554/cam_test
  ```
- Inspect runtime paths from inside the internal network:
  ```bash
  docker exec sentinel-mediamtx wget -q -O - http://127.0.0.1:9997/v3/paths/list
  ```
- Note: `authMethod: http` delegates every `publish`/`read`/`playback`/`api`/`metrics` request to `POST /api/v1/internal/mediamtx/auth` (deny-by-default `401` in Phase 23; camera/stream auth rules added in Phases 24–25).
- Mobile operator tips: Install the PWA from `/mobile/stream` for standalone full-screen streaming, keep the screen active while streaming (screen wake lock is requested automatically), and enable **Data saver** in stream settings on weak cellular links.

## ML Performance, Capacity & Backend Rollback (Phase 41)
- **Stage metrics**: `pipeline_stage_duration_seconds{stage}` is exposed on `/metrics` and recorded by `PipelineRunner`.
- **Degrade rules**: When consumer lag exceeds `500` or capture-to-alert p95 approaches `5 s`, reduce sampler active fps to `2 fps` and rely on `TrackStateStore` LRU/TTL eviction (`max_tracks=1000`, `max_unseen_ms=120000`).
- **Backend rollback**: Switch `EMBEDDER_BACKEND=torch` (with `FP16=true` on CUDA or `false` on CPU) and restart `ml-service` to revert from `onnx` or `trt` immediately without changing model weights.

## Chaos & Component Recovery Playbook (Phase 51)
| Failure Scenario | Expected Impact | Recovery Action | Target Recovery |
|---|---|---|---|
| ML worker crash (`kill-ml-worker`) | `Pipeline degraded` chip shown (admin); sampler drops stale frames | Container restarts automatically; Kafka offset replays uncommitted frames | `<= 30 s` |
| Kafka broker pause (`pause-kafka`) | Outbox buffers domain events in MongoDB | Unpause/restart Kafka; outbox relay drains buffered events | `<= 20 s` |
| Redis restart (`restart-redis`) | Cache falls back to MongoDB; BullMQ reconnects | Automatic client reconnect (`enableReadyCheck: true`) | `<= 15 s` |
| MediaMTX stop (`stop-mediamtx`) | Live preview flips offline/reconnecting | Restart MediaMTX; WHIP/WHEP peers reconnect | `<= 20 s` |
| WebSocket drop (`drop-sockets`) | `Live updates paused` banner; jittered reconnect refetch | Clients reconnect with `1s–15s` jittered backoff | `<= 15 s` |
| MongoDB latency (`delay-mongo`) | Slow-request warn logs `> 300 ms`; pool bounds waiters | Latency clears; `maxPoolSize=50` drains backlog | `<= 15 s` |

## ML Drift & Override Pause Response (Phase 51b)
- **Drift alerts**: Review `GET /admin/models/metrics` or `/admin/models` Monitoring tab; inspect PSI (`> 0.2`) and KS per camera.
- **Pending recalibration tasks**: `RetrainingTriggerPolicy` creates `pending_admin_approval` tasks only; never retrains automatically.
- **Override rate pause**: When auto-verified override rate exceeds `5%` (`N >= 20`), `verification.override.high` feeds auto-pause (`Phase 42c`).

## Continuous Training & GPU Lease (Phase 51d)
- **GPU lease (`lock:gpu:training`)**: Live inference never waits on training; `ReidFineTuner` pauses if live p95 exceeds `300 ms`.
- **Rollback**: Disable the weekly `TrainingSchedulerJob` setting; Phase 51d only registers `pending` artifacts and never activates weights.

## Shadow Mode & Model Rollback (Phase 51e)
- **Promotion**: Use `/admin/models` Shadow tab (`POST /admin/models/:name/:version/promote` with step-up); Re-ID promotion triggers `ReindexProcessor` before swapping `ACTIVE_VECTOR_INDEX`.
- **Rollback**: `POST /admin/models/:name/rollback` restores the previous active version and `PREVIOUS_VECTOR_INDEX` stays intact until the new index is confirmed.

## Background Jobs & Write-Behind Flush (Phase 52)
- **On-demand execution**: Use `/admin/jobs` (`GET /admin/jobs`, `POST /admin/jobs/:name/run`, `super_admin` only); `JobRegistryService` acquires `lock:job:{name}` in Redis so two API/worker instances never run the same job concurrently.
- **Crash-safe `db-flush`**: `WriteBehindBuffer.drain` atomically `RENAME`s `buf:{name}` to `buf:{name}:processing` before `bulkWrite`; on crash, the next drain recovers `:processing`.

## Staging Deployment & Rollback (Phase 57)
- **Production images**: `Dockerfile.web`, `Dockerfile.api`, `Dockerfile.ml`, and `Dockerfile.ml.cuda` (multi-stage, non-root, pinned base digests, `HEALTHCHECK`).
- **Reverse proxy & TURN**: `infra/caddy/Caddyfile` terminates TLS and proxies web (`3000`), api (`4000`), sockets, and MediaMTX WHIP/WHEP (`8889`). Internal ports (`mediamtx:9997`, `kafka:9092`, `redis:6379`) are never exposed publicly. `infra/coturn/turnserver.conf` relays mobile WebRTC over `3478/udp,tcp`, `5349/tcp`, and `49152-65535/udp` with short-lived HMAC-SHA1 credentials from `GET /api/v1/stream/ice-servers`.
- **Release order**: `scripts/release.sh` pulls images, runs `migrate.js up`, `index-drift-check.js`, and `pinecone-setup.js`, then starts `ml`, `api`/`worker`, and `web`/`caddy`/`coturn`/`mediamtx`.
- **CD & smoke tests**: `.github/workflows/deploy-staging.yml` deploys on push to `main` and runs `scripts/smoke.sh` (web health, API liveness, login, camera status, `/stream/ice-servers`), triggering `scripts/rollback.sh` automatically on failure.
- **Rollback procedure**: Run `bash scripts/rollback.sh [previous-tag]` on the staging host to pull the previous `PREVIOUS_IMAGE_TAG` from `.deploy-state` (or explicit tag), restart `ml`, `api`, `worker`, and `web`, and re-run `scripts/smoke.sh`.
