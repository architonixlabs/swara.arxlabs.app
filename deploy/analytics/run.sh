#!/bin/sh
# Regenerate a static GoAccess report from the nginx access log every 60s, and serve it on :80.
set -e
LOG=/var/log/nginx/access.log
WWW=/www
mkdir -p "$WWW"
echo '<!doctype html><meta charset=utf-8><title>Swara analytics</title><body style="font-family:system-ui;padding:2rem">Warming up — analytics will appear once there is some traffic. Refresh in a minute.</body>' > "$WWW/index.html"

(
  while true; do
    if [ -s "$LOG" ]; then
      goaccess "$LOG" \
        --no-global-config \
        --log-format=COMBINED \
        --html-report-title="Swara — analytics" \
        --ignore-crawlers \
        -o "$WWW/index.html.tmp" 2>/dev/null && mv -f "$WWW/index.html.tmp" "$WWW/index.html" || true
    fi
    sleep 60
  done
) &

exec busybox httpd -f -v -p 80 -h "$WWW"
