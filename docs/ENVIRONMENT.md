# Environment

Never commit secrets. Keep each app's `.env.example` in sync. Typed config only; no `process.env` outside the configuration lib.

## Prerequisites
Node 20+, pnpm, Python 3.11+, Docker, a GPU host (CUDA) for training and the pipeline (training must not share the live GPU), accounts for MongoDB Atlas (transactions), Pinecone, Cloudinary, Brevo, Google and GitHub OAuth.

Verified local tool versions (2026-11-28):
- Node: `v24.11.1`
- pnpm: `12.15.0`
- Python: `3.14.0`
- Git: `2.49.0.windows.1`

Default local ports & infrastructure endpoints:
- `frontend`: `3000`
- `backend` (API): `4000`
- `ml-service`: `8000`
- `redis`: `127.0.0.1:6379` (host) / `redis:6379` (Docker network `sentinel-net`)
- `kafka`: `localhost:9094` (host apps via `EXTERNAL` listener) / `kafka:9092` (containers via `PLAINTEXT` listener)
- `SITE_TIMEZONE`: IANA timezone validated at startup via `Intl.DateTimeFormat` (display only; all stored, event, and API timestamps are UTC).
- `CORS_ORIGINS`: Comma-separated allowed browser origins (default `http://localhost:3000`).
- `KAFKA_BROKERS`: Comma-separated Kafka broker addresses (default `localhost:9094` for host apps).
- `OTEL_EXPORTER_OTLP_ENDPOINT`: Optional OTLP HTTP collector endpoint (e.g. `http://127.0.0.1:4318`) for OpenTelemetry trace export.
- `GRAFANA_ADMIN_PASSWORD`: Optional Grafana admin password for Docker Compose (default `admin`, port `3002`).
- `MLFLOW_TRACKING_URI`: Internal MLflow tracking URI (`http://mlflow:5000` on `sentinel-net` or `sqlite:///...` locally; never exposed publicly).
- `BREVO_API_KEY` / `MAIL_FROM` / `WEB_URL`: Transactional email delivery via Brevo (`WEB_URL` defaults to `http://localhost:3000`; `BREVO_API_KEY` required only for live email delivery).
- `JWT_ACCESS_SECRET` / `JWT_ACCESS_TTL_SEC` / `JWT_ISSUER` / `REFRESH_TTL_SEC` / `COOKIE_DOMAIN`: Access JWT signing (default 900s = 15m) and Redis refresh session TTL (default 604800s = 7d).
- `OAUTH_REDIRECT_BASE` / `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`: Google & GitHub OAuth credentials (`OAUTH_REDIRECT_BASE` defaults to `http://localhost:4000/api/v1/auth`).
- `SECRET_BOX_KEY`: Base64-encoded 32-byte AES-256-GCM key for encrypting RTSP URLs at rest (`AesGcmSecretBox`).

## backend (api and worker)
NODE_ENV, PORT, CORS_ORIGINS, SITE_TIMEZONE (IANA, display only), MONGODB_URI, REDIS_URL, KAFKA_BROKERS, JWT_ACCESS_SECRET, JWT_ACCESS_TTL, REFRESH_TTL, COOKIE_DOMAIN, SECRET_BOX_KEY, PINECONE_API_KEY, PINECONE_INDEX_FACE, PINECONE_INDEX_REID, ACTIVE_VECTOR_INDEX, EMBEDDING_DIM, CLOUDINARY_*, BREVO_API_KEY, MAIL_FROM, GOOGLE_*, GITHUB_*, OAUTH_REDIRECT_BASE, WEB_URL, ML_BASE_URL, ML_SERVICE_TOKEN, MEDIAMTX_API_URL, SIGNED_URL_TTL_SEC (300), TURN_URLS, TURN_STATIC_SECRET, TURN_TTL_SEC (3600), OUTBOX_BATCH_SIZE, OUTBOX_MAX_ATTEMPTS, WORKER_CONCURRENCY.

## ml-service
KAFKA_BROKERS, REDIS_URL, PINECONE_*, ACTIVE_VECTOR_INDEX, API_BASE_URL, ML_SERVICE_TOKEN, MODEL_DIR, MODEL_VERSION, DEVICE, FP16, EMBEDDER_BACKEND (torch|onnx|trt), BATCH_SIZE, BATCH_MAX_WAIT_MS, MLFLOW_TRACKING_URI, IMAGE_HOST_ALLOWLIST, CLOTHING_WINDOW_HOURS (default 12), TRAIN_GPU_LEASE_TTL.

## frontend
NEXT_PUBLIC_API_URL, NEXT_PUBLIC_SOCKET_URL, NEXT_PUBLIC_MAP_STYLE_URL, NEXT_PUBLIC_APP_VERSION, NEXT_PUBLIC_COMMIT_SHA, API_ORIGIN (rewrite target), PLAYWRIGHT_PORT (optional E2E test server port, default `3100`).

## Staging
See `.env.staging.example` for the full staging environment variable template (injected via CI/host secret store; never committed).

## Setup
1. Copy `.env.example` to `.env` in backend, frontend and ml-service and fill values.
2. `pnpm infra:up`, `pnpm infra:topics`.
3. `pnpm --filter backend migrate:up`, then the Pinecone index script; `create-admin` CLI.
4. Start api, worker, ml, sampler, frontend.
5. Re-ID training (`python -m src.training.reid.train --config configs/reid_osnet.yaml`): requires CUDA GPU (`DEVICE=cuda`), Market-1501, MSMT17, and frozen Phase 10 campus manifest.
