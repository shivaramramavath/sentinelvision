#!/usr/bin/env bash
set -euo pipefail

# Staging smoke test suite:
# 1. Web health (/api/health)
# 2. API liveness (/api/v1/health/live)
# 3. Login (POST /api/v1/auth/login)
# 4. Camera status (GET /api/v1/cameras)
# 5. Candidate / ICE server path (GET /api/v1/stream/ice-servers)

BASE_URL="${BASE_URL:?BASE_URL must be set, e.g. https://staging.sentinelvision.example.com}"
SMOKE_EMAIL="${SMOKE_EMAIL:?SMOKE_EMAIL must be set}"
SMOKE_PASSWORD="${SMOKE_PASSWORD:?SMOKE_PASSWORD must be set}"

echo "==> 1/5 Checking web health"
curl -fsS "${BASE_URL}/api/health" | grep -q '"status":"ok"'

echo "==> 2/5 Checking API liveness"
curl -fsS "${BASE_URL}/api/v1/health/live" >/dev/null

echo "==> 3/5 Verifying login"
COOKIE_JAR="$(mktemp)"
trap 'rm -f "${COOKIE_JAR}"' EXIT

LOGIN_RES="$(curl -fsS -c "${COOKIE_JAR}" -H 'Content-Type: application/json' \
  -d "{\"email\":\"${SMOKE_EMAIL}\",\"password\":\"${SMOKE_PASSWORD}\",\"audience\":\"web\"}" \
  "${BASE_URL}/api/v1/auth/login")"
echo "${LOGIN_RES}" | grep -q '"user"'

echo "==> 4/5 Checking camera status endpoint"
curl -fsS -b "${COOKIE_JAR}" "${BASE_URL}/api/v1/cameras?limit=1" | grep -q '"items"'

echo "==> 5/5 Checking WebRTC ICE servers and candidate path"
curl -fsS -b "${COOKIE_JAR}" "${BASE_URL}/api/v1/stream/ice-servers" | grep -q '"iceServers"'

echo "==> All staging smoke tests passed"
