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
- Test camera: loop a real video to RTSP with ffmpeg (phase 23).
