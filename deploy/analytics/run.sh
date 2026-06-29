#!/bin/sh
# Centralized analytics: each app drops its nginx access log at /logs/<app>/access.log (a shared
# host dir bind-mounted read-only). Every 60s, regenerate a GoAccess report per app and an index
# linking them. Served on :80 with HTTP basic auth (ANALYTICS_AUTH=user:pass).
set -e
LOGS=/logs
WWW=/www
mkdir -p "$WWW"

build_index() {
  {
    echo '<!doctype html><meta charset=utf-8><title>Architonix — analytics</title>'
    echo '<body style="font-family:system-ui;max-width:40rem;margin:3rem auto;padding:0 1rem">'
    echo '<h1>Architonix — analytics</h1><p>Per-app dashboards (GoAccess, from server logs):</p><ul>'
    found=0
    for d in "$LOGS"/*/; do
      [ -d "$d" ] || continue
      app=$(basename "$d")
      echo "<li><a href=\"/$app/\">$app</a></li>"
      found=1
    done
    [ "$found" = 0 ] && echo '<li><em>no apps reporting yet — generate some traffic</em></li>'
    echo '</ul></body>'
  } > "$WWW/index.html"
}

(
  while true; do
    build_index
    for d in "$LOGS"/*/; do
      [ -d "$d" ] || continue
      app=$(basename "$d")
      log="${d%/}/access.log"
      [ -s "$log" ] || continue
      mkdir -p "$WWW/$app"
      goaccess "$log" \
        --no-global-config \
        --log-format=COMBINED \
        --html-report-title="$app — analytics" \
        --ignore-crawlers \
        -o "$WWW/$app/index.html.tmp" 2>/dev/null && mv -f "$WWW/$app/index.html.tmp" "$WWW/$app/index.html" || true
    done
    sleep 60
  done
) &

if [ -n "$ANALYTICS_AUTH" ]; then
  exec darkhttpd "$WWW" --port 80 --addr 0.0.0.0 --auth "$ANALYTICS_AUTH"
else
  echo "[analytics] WARNING: no ANALYTICS_AUTH set — dashboard is unauthenticated"
  exec darkhttpd "$WWW" --port 80 --addr 0.0.0.0
fi
