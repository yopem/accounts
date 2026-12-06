#!/bin/sh
set -eu

if [ "$#" -gt 0 ]; then
    exec tinyauth "$@"
fi

TINYAUTH_SERVER_ADDRESS=127.0.0.1 TINYAUTH_SERVER_PORT=3001 tinyauth &
backend=$!
caddy run --config /etc/caddy/Caddyfile --adapter caddyfile &
gateway=$!

stop() {
    kill "$backend" "$gateway" 2>/dev/null || true
    wait "$backend" "$gateway" 2>/dev/null || true
}

trap 'stop; exit 0' TERM INT
status=0
wait -n "$backend" "$gateway" || status=$?
stop
exit "$((status == 0 ? 1 : status))"
