#!/usr/bin/env bash
# Boots the new web/ (Vite, port 5173) and api/ (FastAPI, port 8000).
# Legacy Frontend/ and Server/ are no longer started here — they remain in
# the repo for reference and can be invoked manually if needed.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_ROOT"

# --- venv ---
if [ ! -d ".iEXAM" ]; then
  echo "ERROR: virtualenv .iEXAM not found. Run: python3 -m venv .iEXAM && source .iEXAM/bin/activate && pip install -r requirements.txt" >&2
  exit 1
fi
# shellcheck disable=SC1091
source .iEXAM/bin/activate

# --- log file ---
mkdir -p Logs
: > Logs/log.txt

# --- free ports ---
for port in 8000 5173; do
  pid="$(lsof -ti :$port || true)"
  if [ -n "$pid" ]; then
    echo "killing process on port $port (pid=$pid)"
    kill -9 "$pid" || true
  fi
done

# --- web deps (only if missing) ---
if [ ! -d "web/node_modules" ]; then
  echo "installing web/ dependencies..."
  (cd web && npm install)
fi

# --- start api ---
echo "starting api/ on http://127.0.0.1:8000"
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --reload \
  >> Logs/uvicorn.stdout.log 2>&1 &
API_PID=$!

# --- start web ---
echo "starting web/ on http://127.0.0.1:5173"
(cd web && npm run dev) &
WEB_PID=$!

trap 'kill $API_PID $WEB_PID 2>/dev/null || true' EXIT INT TERM
wait
