#!/usr/bin/env bash
# Deploy Swara to the remote Ubuntu Docker host (via an SSH Docker context).
# Usage:  ./deploy.sh [dev|prod] [up|build|down|restart|logs|ps]   (default: dev up)
set -euo pipefail
cd "$(dirname "$0")"

ENV="${1:-dev}"
ACTION="${2:-up}"

[ -f deploy/remote.conf ] || { echo "Missing deploy/remote.conf — copy deploy/remote.conf.example."; exit 1; }
# shellcheck disable=SC1091
set -a; . deploy/remote.conf; set +a
: "${CONTEXT:?remote.conf needs CONTEXT}"
: "${SSH_HOST:?remote.conf needs SSH_HOST}"
: "${SLUG:?remote.conf needs SLUG}"

docker context ls --format '{{.Name}}' | grep -qx "$CONTEXT" \
  || docker context create "$CONTEXT" --docker "host=ssh://$SSH_HOST"

PROJECT="$SLUG-$ENV"
FILES=(-f docker-compose.yml)
[ "$ENV" = prod ] && FILES+=(-f docker-compose.prod.yml)

if [ "$ENV" = prod ] && [[ "$ACTION" =~ ^(up|build|restart)$ ]]; then
  read -r -p "Deploy PROD ($PROJECT)? type 'prod' to confirm: " a
  [ "$a" = prod ] || { echo aborted; exit 1; }
fi

C=(docker --context "$CONTEXT" compose -p "$PROJECT" "${FILES[@]}")
echo "[deploy] $ENV/$ACTION -> context '$CONTEXT', project '$PROJECT'"
case "$ACTION" in
  up)      "${C[@]}" up -d --build ;;
  build)   "${C[@]}" build ;;
  down)    "${C[@]}" down ;;
  restart) "${C[@]}" restart ;;
  logs)    "${C[@]}" logs -f --tail=100 ;;
  ps)      "${C[@]}" ps ;;
esac
