#!/usr/bin/env bash
# Starts the QuickCart demo app on a free port, runs one k6 scenario against it,
# then stops only the app it started.
#   ./scripts/run-local.sh smoke
#   LATENCY_MS=150 ./scripts/run-local.sh load     # simulate a slow backend and watch thresholds fail
set -euo pipefail
SCENARIO="${1:-smoke}"
cd "$(dirname "$0")/.."

# Pick a free port unless one is given, so we never collide with another local server.
PORT="${PORT:-$(node -e 'const s=require("net").createServer().listen(0,()=>{console.log(s.address().port);s.close()})')}"

PORT="$PORT" ALLOW_RESET=1 STOCK_SCALE="${STOCK_SCALE:-1000}" LATENCY_MS="${LATENCY_MS:-0}" node app/server.mjs >/dev/null 2>&1 &
APP_PID=$!
trap 'kill $APP_PID 2>/dev/null || true' EXIT

# Wait for *our* app: the process must be alive and /health must answer {"status":"ok"}.
for _ in $(seq 1 50); do
  kill -0 "$APP_PID" 2>/dev/null || { echo "QuickCart failed to start on port $PORT" >&2; exit 1; }
  curl -sf "http://localhost:$PORT/health" | grep -q '"status":"ok"' && break
  sleep 0.2
done
curl -sf "http://localhost:$PORT/health" | grep -q '"status":"ok"' || { echo "QuickCart is not answering on port $PORT" >&2; exit 1; }

mkdir -p results
echo "QuickCart on port $PORT (pid $APP_PID); running scenarios/$SCENARIO.js"
k6 run -e BASE_URL="http://localhost:$PORT" "scenarios/$SCENARIO.js"
