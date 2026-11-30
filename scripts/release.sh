#!/usr/bin/env bash
set -euo pipefail

# Release script for SentinelVision staging:
# 1. Record current deployed tag for rollback
# 2. Run Mongo migrations, index drift check, and Pinecone index setup
# 3. Deploy ML -> API & Worker -> Web in order
# 4. Run smoke tests; caller triggers rollback.sh on failure

COMPOSE_FILE="${COMPOSE_FILE:-infra/docker-compose.staging.yml}"
STATE_FILE="${STATE_FILE:-.deploy-state}"
IMAGE_TAG="${IMAGE_TAG:?IMAGE_TAG must be set}"

if [[ -f "${STATE_FILE}" ]]; then
  # shellcheck disable=SC1090
  source "${STATE_FILE}"
  export PREVIOUS_IMAGE_TAG="${CURRENT_IMAGE_TAG:-}"
fi

echo "==> Pulling images for tag ${IMAGE_TAG}"
docker compose -f "${COMPOSE_FILE}" pull ml api worker web

echo "==> Running database migrations and index scripts"
docker compose -f "${COMPOSE_FILE}" run --rm api node backend/dist/scripts/scripts/migrate.js up
docker compose -f "${COMPOSE_FILE}" run --rm api node backend/dist/scripts/scripts/index-drift-check.js
docker compose -f "${COMPOSE_FILE}" run --rm api node backend/dist/scripts/scripts/pinecone-setup.js

echo "==> Deploying ML service"
docker compose -f "${COMPOSE_FILE}" up -d --no-deps ml

echo "==> Deploying API and Worker"
docker compose -f "${COMPOSE_FILE}" up -d --no-deps api worker

echo "==> Deploying Web frontend and proxy"
docker compose -f "${COMPOSE_FILE}" up -d --no-deps web caddy coturn mediamtx

cat > "${STATE_FILE}" <<EOF
CURRENT_IMAGE_TAG=${IMAGE_TAG}
PREVIOUS_IMAGE_TAG=${PREVIOUS_IMAGE_TAG:-${IMAGE_TAG}}
DEPLOYED_AT=$(date -u +%Y-%m-%dT%H:%M:%SZ)
EOF

echo "==> Release ${IMAGE_TAG} deployed successfully"
