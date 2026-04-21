# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Project Does

**i-EXAM** is a network security analysis toolset. Users upload a network topology (JSON files describing nodes, edges, CVEs) and the system uses AI planning (PDDL + Fast Downward / ForbidIterative) and an LLM (OpenAI) to:
1. Generate PDDL problem files from the network data
2. Find optimal or top-K attack plans
3. Evaluate two security metrics with or without heuristics
4. Return LLM-generated natural-language explanations of the plans

## Running the Application

**Full startup (normal dev):**
```bash
source .iEXAM/bin/activate
./start.sh         # builds React frontend, then starts uvicorn
```
`start.sh` also kills any process on port 8000, clears logs and stale data, and rebuilds the frontend before launching.

**Backend only (skip frontend rebuild):**
```bash
source .iEXAM/bin/activate
python -m uvicorn Server.main:app --reload --host 127.0.0.1 --port 8000
```

**Frontend dev server (separate terminal):**
```bash
cd Frontend && npm start   # runs on localhost:3000
```

**Docker:**
```bash
docker-compose up --build
```
Requires a `.venv` file (not `.env`) containing environment variables for the container.

## Setup / Install

```bash
python3 -m venv .iEXAM
source .iEXAM/bin/activate
pip install -r requirements.txt
cd Frontend && npm install
```

The virtual environment is named `.iEXAM` (not the default `venv`).

## Architecture

```
iEXAM-Toolset/
├── Server/main.py          # FastAPI app — all API routes
├── Frontend/src/           # React SPA (built to Frontend/build/)
│   ├── App.js              # Router: /, /plan, /metric1, /metric2
│   └── pages/              # Start, Plan, Metric1, Metric2, LeftPanel
├── Backend/
│   ├── pages/
│   │   ├── data/           # Uploaded JSON files + goal.txt
│   │   ├── handler/        # Orchestration scripts called by server
│   │   ├── _start_i_EXAM/  # PDDL generation from uploaded JSON
│   │   ├── _build_plan/    # Optimal plan + top-K plan builders
│   │   ├── _metric1/       # Metric 1 pipeline (with/without heuristic)
│   │   └── _metric2/       # Metric 2 pipeline (with/without heuristic)
│   ├── downward/           # Fast Downward planner (C++)
│   ├── forbiditerative/    # ForbidIterative planner (top-K plans)
│   └── pddl/               # NetDomain.pddl, NetProblem.pddl
├── Logs/log.txt            # All backend logging goes here
└── input_data/             # Sample input JSON files
```

**Data flow:**
1. Frontend uploads 4 JSON files → saved to `Backend/pages/data/`
2. `/api/generate-pddl` → `_start_i_EXAM/generate_pddl_from_json.py` creates PDDL
3. Plan routes invoke Python scripts in `_build_plan/` which shell out to Fast Downward or ForbidIterative
4. Metric routes invoke scripts in `_metric1/` or `_metric2/` which use OpenAI + the planners
5. Results (plans, explanations) are written to `results/` subdirs and served via GET endpoints
6. `watchfiles` monitors graph JSON files and pushes SSE events to the frontend via `/api/graph-events`

**Required input JSON files:**
- `node-data.json` — network nodes
- `connectivity-edge.json` — edges between nodes
- `cve-data.json` — CVE vulnerability data
- `cve-in-node.json` — CVE-to-node mapping

## Key Design Constraints

- The FastAPI server serves the built React app as static files at `/`. During development run them on separate ports (uvicorn on 8000, React dev server on 3000).
- All backend Python scripts are invoked via `subprocess.run()` from the server — they are not imported as modules. Each script uses `os.path.dirname(os.path.abspath(__file__))` to resolve paths relative to itself.
- `PYTHONPATH` must include `Backend/` when running ForbidIterative scripts (the server sets this automatically for top-K routes).
- Logs go exclusively to `Logs/log.txt`. Wipe it with `./start.sh` or manually.
- The `DOCKER_ENV=1` env var suppresses the auto-open-browser behavior in `Server/main.py`.
- OpenAI API key must be available in the environment (loaded from `.venv` in Docker, or set in shell for local dev).

## MCP Tools: code-review-graph

**IMPORTANT: This project has a knowledge graph. ALWAYS use the
code-review-graph MCP tools BEFORE using Grep/Glob/Read to explore
the codebase.** The graph is faster, cheaper (fewer tokens), and gives
you structural context (callers, dependents, test coverage) that file
scanning cannot.

### When to use graph tools FIRST

- **Exploring code**: `semantic_search_nodes` or `query_graph` instead of Grep
- **Understanding impact**: `get_impact_radius` instead of manually tracing imports
- **Code review**: `detect_changes` + `get_review_context` instead of reading entire files
- **Finding relationships**: `query_graph` with callers_of/callees_of/imports_of/tests_for
- **Architecture questions**: `get_architecture_overview` + `list_communities`

Fall back to Grep/Glob/Read **only** when the graph doesn't cover what you need.
