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

# --- load .env (KEY=value lines) into the environment so uvicorn inherits ---
if [ -f ".env" ]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

# --- log file ---
mkdir -p Logs
: > Logs/log.txt

# --- wipe stale workspace state so sidebar starts locked ---
# Removes uploaded slot files, generated PDDL, cached plan results, and the
# legacy metric2 goal files so a fresh ./start.sh always begins at the Start
# page with Plan/Metric1/Metric2 disabled until the user re-runs the flow.
rm -f Backend/pages/data/connectivity-edge.json \
      Backend/pages/data/cve-data.json \
      Backend/pages/data/cve-in-node.json \
      Backend/pages/data/node-data.json \
      Backend/pages/data/goal.txt \
      Backend/pddl/NetDomain.pddl \
      Backend/pddl/NetProblem.pddl \
      Backend/pddl/newNetProblem.pddl \
      Backend/pages/_metric2/data/goal.txt \
      Backend/pages/_metric2/data/goal-pddl.txt
rm -rf Backend/pages/_build_plan/results

# --- free ports ---
# lsof -ti may return multiple PIDs (one per line) when reloader + worker
# both bind, or when stale processes linger. Kill each individually and
# wait briefly for the port to actually free.
free_port() {
  local port="$1"
  local pids
  pids="$(lsof -ti :"$port" 2>/dev/null || true)"
  if [ -z "$pids" ]; then
    return
  fi
  echo "killing process(es) on port $port: $(echo "$pids" | tr '\n' ' ')"
  echo "$pids" | xargs kill -9 2>/dev/null || true
  # Wait up to 3s for the port to clear.
  for _ in 1 2 3 4 5 6; do
    if [ -z "$(lsof -ti :"$port" 2>/dev/null || true)" ]; then
      return
    fi
    sleep 0.5
  done
  echo "warning: port $port still busy after kill" >&2
}

for port in 8000 5173; do
  free_port "$port"
done

# --- ensure ForbidIterative binaries are visible to the inner Python package ---
# The vendored Fast Downward build lives at Backend/forbiditerative/builds/,
# but planners.py looks under Backend/forbiditerative/forbiditerative/builds/.
# Symlink the latter to the former so plan_topk can find the planner binary.
FI_INNER="Backend/forbiditerative/forbiditerative/builds"
if [ ! -e "$FI_INNER" ] && [ -d "Backend/forbiditerative/builds" ]; then
  ln -s ../builds "$FI_INNER"
  echo "linked $FI_INNER -> ../builds"
fi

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
