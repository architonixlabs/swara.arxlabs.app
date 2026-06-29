#!/usr/bin/env bash
# Run the SonarQube scan against the self-hosted server (LAN). Generates fresh unit-test coverage,
# then runs the official scanner via Docker (no Java needed). Run from any machine that can reach
# the SonarQube instance — including the deploy host.
#
# Usage:  SONAR_TOKEN=<token> ./deploy/sonar-scan.sh
#   SONAR_TOKEN     required — a SonarQube "Analyze" token (My Account → Security → Generate Token)
#   SONAR_HOST_URL  optional — defaults to http://192.168.1.8:7001
set -euo pipefail
HOST="${SONAR_HOST_URL:-http://192.168.1.8:7001}"
: "${SONAR_TOKEN:?Set SONAR_TOKEN (a SonarQube Analyze token from ${HOST} → My Account → Security)}"

echo "[sonar] generating coverage…"
pnpm -w test:coverage

echo "[sonar] scanning → ${HOST}"
docker run --rm \
  -e SONAR_HOST_URL="${HOST}" \
  -e SONAR_TOKEN="${SONAR_TOKEN}" \
  -v "$(pwd):/usr/src" \
  sonarsource/sonar-scanner-cli
echo "[sonar] done — see ${HOST}/dashboard?id=swara"
