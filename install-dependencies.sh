#!/usr/bin/env bash
# Install dependencies for iEXAM-Toolset (web/ + api/).
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$REPO_ROOT"

# ── Python venv + deps ───────────────────────────────────────────────────────
if [ ! -d ".iEXAM" ]; then
  python3 -m venv .iEXAM
fi
# shellcheck disable=SC1091
source .iEXAM/bin/activate
pip install -r requirements.txt

# ── Web (Vite) deps ──────────────────────────────────────────────────────────
(cd web && npm install)

chmod +x start.sh
echo "Done. Activate venv with: source .iEXAM/bin/activate"
