#!/usr/bin/env bash
set -euo pipefail

# Rollback SentinelVision staging to the previous image tag
COMPOSE_FILE="${COMPOSE_FILE:-infra/docker-compose.staging.yml}"
STATE_FILE="${STATE_FILE:-.deploy-state}"

TARGET_TAG="${1:-}"
if [[ -z "${TARGET_TAG}" && -f "${STATE_FILE}" ]]; then
  # shellcheck disable=SC1090
  source "${STATE_FILE}"
  TARGET_TAG="${PREVIOUS_IMAGE_TAG:-}"
fi

if [[ -z "${TARGET_TAG}" ]]; then
  echo "ERROR: No rollback target tag provided and PREVIOUS_IMAGE_TAG not found in ${STATE_FILE}" >&2
  exit 1
fi

echo "==> Rolling back staging to image tag ${TARGET_TAG}"
export IMAGE_TAG="${TARGET_TAG}"

docker compose -f "${COMPOSE_FILE}" pull ml api worker web
docker compose -f "${COMPOSE_FILE}" up -d --no-deps ml api worker web

cat > "${STATE_FILE}" <<EOF
CURRENT_IMAGE_TAG=${TARGET_TAG}
PREVIOUS_IMAGE_TAG=${TARGET_TAG}
ROLLED_BACK_AT=$(date -u +%Y-%m-%dT%H:%M:%SZ)
EOF

echo "==> Rollback to ${TARGET_TAG} complete"
