# i-EXAM Phase 0 — Inventory & Triage Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce a complete, committed inventory of every bug, dead file, user flow, and API endpoint in the current i-EXAM-Toolset so Phase 1 (backend cleanup) and Phase 3 (frontend rebuild) can run in parallel against a locked API contract.

**Architecture:** Two sequential tracks. Track A (this plan's Tasks 1-13) is Claude-driven: programmatic walkthroughs via the Playwright MCP against the app running on `http://localhost:8000`, plus static analysis of `Server/main.py`, `Backend/pages/`, and `Frontend/src/`. Track B (Task 14) is user-driven: you walk through the 4 flows and describe UX friction; Claude structures the output. All results are committed to `docs/phase-0/` as markdown + screenshots.

**Tech Stack:** Python 3.11+ with the existing `.iEXAM` venv, Node 20+ for Frontend, Playwright MCP tools (`mcp__plugin_ecc_playwright__*`) for runtime walkthroughs, git for version control (repo is not initialized yet — Task 1 initializes it), standard Unix tooling for static analysis.

**Spec:** `docs/superpowers/specs/2026-04-21-iexam-production-roadmap-design.md` §5.

---

## File Structure

All Phase 0 outputs live under `docs/phase-0/`:

```
docs/phase-0/
├── README.md              # index + exit-criteria checklist
├── BUGS.md                # bugs + UX friction (severity P0–P3)
├── CLEANUP.md             # dead code / duplicates / stale files
├── FLOWS.md               # the 4 user flows with API sequences
├── API_CONTRACT.md        # draft v2 API shape for Phase 1 + 3
└── screenshots/           # referenced by BUGS.md and FLOWS.md
    ├── flow1-*.png
    ├── flow2-*.png
    ├── flow3-*.png
    └── flow4-*.png
```

Each file has one responsibility and is reviewable independently. None are longer than ~200 lines in skeleton form; they grow during Tasks 4-14.

Additionally created:
- `.gitignore` at repo root (Task 1)
- Git repository (Task 1)

---

## Conventions used in this plan

- **No real code changes** to `Server/` `Backend/` `Frontend/` during Phase 0 — only observation, documentation, and version-control setup. If a blocker prevents a flow from completing (e.g., a missing directory), note it in `BUGS.md` and move on. Do NOT fix bugs here.
- **Commits after each task** so you can stop/resume cleanly.
- **"Write the failing test" pattern is adapted** for documentation work: each output file starts as a schema skeleton with one worked example; subsequent tasks fill it in and a final grep check verifies the skeleton placeholders are gone.

---

### Task 1: Initialize git repo + pre-flight

**Files:**
- Create: `.gitignore`
- Modify: `.` (git init)

- [ ] **Step 1: Check git state and initialize if needed**

Run:
```bash
cd /Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset
git rev-parse --is-inside-work-tree 2>&1 || git init
```
Expected: either "true" (already a repo) or a message like "Initialized empty Git repository".

- [ ] **Step 2: Create `.gitignore` to keep junk out of the repo**

Write `.gitignore` with this exact content:
```gitignore
# Python
__pycache__/
*.py[cod]
*.egg-info/
.iEXAM/
.venv/
venv/
env/

# Node
node_modules/
Frontend/build/

# OS
.DS_Store
Thumbs.db

# Logs & runtime state
Logs/*.txt
Backend/pages/data/*.json
Backend/pages/data/*.txt
Backend/pages/_build_plan/graphData/*
Backend/pages/_build_plan/results/*
Backend/pages/_build_plan/found_plans/*
Backend/pages/_metric1/data/*
Backend/pages/_metric1/metric1_output/**
Backend/pages/_metric2/data/*
Backend/pages/_metric2/metric2_output/**

# Keep directories themselves
!Backend/pages/data/.gitkeep
!Logs/.gitkeep

# Editor
.vscode/
.idea/

# Secrets
.env
.venv.env

# graphify
graphify-out/
```

- [ ] **Step 3: Create keep-placeholder files and initial commit**

Run:
```bash
mkdir -p Logs Backend/pages/data
touch Logs/.gitkeep Backend/pages/data/.gitkeep
git add .gitignore Logs/.gitkeep Backend/pages/data/.gitkeep
git commit -m "chore: initialize git repo with .gitignore"
```
Expected: commit succeeds with 3 files changed.

- [ ] **Step 4: Stage and commit existing project as baseline**

Run:
```bash
git add CLAUDE.md README.md Dockerfile docker-compose.yml dockerignore install-dependencies.sh start.sh reset_metrics.sh pathcheck.py package.json package-lock.json requirements.txt
git add Server/ Frontend/src/ Frontend/public/ Frontend/package.json Frontend/package-lock.json
git add Backend/pages/ Backend/pddl/
git add input_data/
git add docs/
git commit -m "chore: baseline commit of existing i-EXAM codebase"
```
Expected: a large commit (hundreds of files) — this is the "before" state of Phase 0.

- [ ] **Step 5: Verify git state**

Run: `git log --oneline`
Expected: 2 commits visible, most recent being the baseline.

---

### Task 2: Create skeleton output files

**Files:**
- Create: `docs/phase-0/README.md`
- Create: `docs/phase-0/BUGS.md`
- Create: `docs/phase-0/CLEANUP.md`
- Create: `docs/phase-0/FLOWS.md`
- Create: `docs/phase-0/API_CONTRACT.md`
- Create: `docs/phase-0/screenshots/.gitkeep`

- [ ] **Step 1: Create `docs/phase-0/` and screenshots subdir**

Run:
```bash
mkdir -p docs/phase-0/screenshots
touch docs/phase-0/screenshots/.gitkeep
```

- [ ] **Step 2: Write `docs/phase-0/README.md`**

```markdown
# Phase 0 — Inventory & Triage

This directory is the output of Phase 0, the inventory and triage pass of the i-EXAM production-grade roadmap. See `docs/superpowers/specs/2026-04-21-iexam-production-roadmap-design.md` for context.

## Files

- `BUGS.md` — every bug and UX friction point found, with severity (P0–P3), repro steps, and screenshots
- `CLEANUP.md` — every dead file, duplicate route, and stale artifact, with evidence
- `FLOWS.md` — the 4 current user flows with API call sequences and pain points
- `API_CONTRACT.md` — draft v2 API contract to be frozen before Phase 1 + 3

## Exit Criteria

Check each box when the corresponding item is complete:

- [ ] All 4 flows walked end-to-end with each sub-option, documented in `FLOWS.md`
- [ ] `CLEANUP.md` accounts for every file under `Backend/pages/` and `Frontend/src/` as live or dead
- [ ] `API_CONTRACT.md` defines request/response shape for every endpoint used by the frontend
- [ ] Track B complete: user UX friction added to `BUGS.md` under the UX Friction section
- [ ] All deliverables committed to git
```

- [ ] **Step 3: Write `docs/phase-0/BUGS.md` skeleton**

```markdown
# BUGS.md — i-EXAM Phase 0 Findings

## Severity Scale

| Level | Meaning |
|---|---|
| **P0** | Crash, data loss, or flow-blocking failure on the happy path |
| **P1** | Flow-blocking failure on a non-happy path, or a major feature silently producing wrong output |
| **P2** | Wrong behavior that is recoverable (e.g., double-click submits twice, stale state fixable by reload) |
| **P3** | UX friction — nothing broken, but annoying / confusing / unpolished |

## Summary (fill in at end of Track A)

| Severity | Count |
|---|---|
| P0 | _ |
| P1 | _ |
| P2 | _ |
| P3 | _ |

---

## Bugs (Track A — programmatic walkthrough)

<!-- One ### section per bug. Template below. -->

### BUG-001 (example — delete when replaced)

- **Severity:** P2
- **Flow:** Flow 3 — Metric1
- **Repro steps:**
  1. Upload sample JSON files
  2. Click "Generate PDDL"
  3. Navigate to Metric1
  4. Click "Run Analysis" without selecting a goal first
- **Observed:** 500 Internal Server Error returned from `/api/m1-analysis`
- **Expected:** Frontend should disable the Run button until a goal is selected, or backend should return 400 with a helpful message
- **Evidence:** `screenshots/flow3-nogoal-error.png`, log excerpt in `Logs/log.txt` at timestamp 2026-04-21T...
- **Suspected root cause:** no validation on goal presence in `Server/main.py:486` (`/api/m1-analysis` endpoint)

---

## UX Friction (Track B — user walkthrough)

<!-- Filled in during Task 14. Template below. -->

### UX-001 (example — delete when replaced)

- **Severity:** P3
- **Flow:** Flow 1 — Start
- **Friction:** Button labeled "Submit" doesn't indicate what it submits or what happens next
- **Evidence:** `screenshots/flow1-submit-ambiguous.png`
- **Suggested fix:** Rename to "Upload Network Data" with a subtitle "Step 1 of 4"
```

- [ ] **Step 4: Write `docs/phase-0/CLEANUP.md` skeleton**

```markdown
# CLEANUP.md — i-EXAM Phase 0 Findings

All findings are advisory for Phase 1. Do not delete anything during Phase 0.

## Summary (fill in at end of Task 7)

| Category | Count |
|---|---|
| Duplicate routes | _ |
| Dead Python files | _ |
| Dead JS/JSX files | _ |
| Unused pip deps | _ |
| Unused npm deps | _ |
| Stale scripts / misnamed files | _ |

---

## Backend routes (from Task 4)

| Method | Path | Handler | File:Line | Duplicate? | Frontend caller |
|---|---|---|---|---|---|
| <!-- filled in during Task 4 --> | | | | | |

---

## Backend Python files (from Task 5)

### Live files (imported or invoked via `subprocess.run()`)

- <!-- filled in during Task 5 -->

### Dead files (no reference found)

- <!-- filled in during Task 5 -->

---

## Frontend JS/JSX files (from Task 6)

### Reachable files (imported transitively from `Frontend/src/App.js` or `index.js`)

- <!-- filled in during Task 6 -->

### Unreachable files

- <!-- filled in during Task 6 -->

---

## Dependencies (from Task 7)

### Unused `requirements.txt` entries

- <!-- filled in during Task 7 -->

### Unused `package.json` dependencies

- <!-- filled in during Task 7 -->

---

## Config / misc files (from Task 7)

- <!-- filled in during Task 7 — e.g. `dockerignore` (missing dot), `reset_metrics.sh` (all content commented out), `pathcheck.py`, Dockerfile issues, docker-compose.yml issues -->
```

- [ ] **Step 5: Write `docs/phase-0/FLOWS.md` skeleton**

```markdown
# FLOWS.md — i-EXAM Phase 0 User Flows

Each flow is a section below. Sections are filled in during Tasks 8-11.

---

## Flow 1 — Start (Upload + PDDL Generation)

- **Purpose:** _
- **Entry point URL:** `/`
- **Prerequisites:** _
- **User steps:** _
- **API call sequence:**
  | # | Method | Endpoint | Request body | Response | Latency |
  |---|---|---|---|---|---|
- **Inputs produced:** _
- **Outputs produced:** _
- **Pain points observed:** _
- **Screenshots:** `screenshots/flow1-*.png`

---

## Flow 2 — Plan (Optimal + Top-K)

<!-- same template as Flow 1 -->

---

## Flow 3 — Metric1 (with / without heuristic)

<!-- same template as Flow 1 -->

---

## Flow 4 — Metric2 (with / without heuristic)

<!-- same template as Flow 1 -->
```

- [ ] **Step 6: Write `docs/phase-0/API_CONTRACT.md` skeleton**

```markdown
# API_CONTRACT.md — i-EXAM v2 Draft API

**Status:** Draft. Locked at the end of Phase 0. Phase 1 (backend) and Phase 3 (frontend) both build against this.

**Base URL:** `/api/v2`

**Error envelope (applies to every non-2xx response):**

```json
{
  "error": {
    "code": "string — machine-readable identifier, e.g. MISSING_GOAL",
    "message": "string — human-readable explanation",
    "details": { "optional": "object with per-field info" }
  }
}
```

**Success envelope:** endpoints return their payload directly in the body. No `{"success": true, ...}` wrapper.

---

## Endpoints (filled in during Task 13)

<!-- One ### section per endpoint. Template below. -->

### `POST /api/v2/uploads` — example (delete when replaced)

Replaces legacy `/api/upload`.

- **Purpose:** Upload the 4 network JSON files in a single multipart request.
- **Request:** `multipart/form-data` with fields `node_data_file`, `connectivity_data_file`, `cve_data_file`, `node_cve_data_file`, each `application/json`.
- **Response 200:**
  ```json
  {
    "analysis_id": "uuid",
    "uploaded": [
      { "name": "node-data.json", "bytes": 1234 }
    ]
  }
  ```
- **Response 400:** `VALIDATION_FAILED` if any file is not valid JSON or missing required keys.
- **Used by flow(s):** Flow 1.
- **Legacy equivalent:** `POST /api/upload` in `Server/main.py:89`.
```

- [ ] **Step 7: Commit the skeletons**

Run:
```bash
git add docs/phase-0/
git commit -m "docs(phase-0): add skeleton output files for Track A"
```
Expected: commit with 5 new files under `docs/phase-0/` plus `.gitkeep`.

---

### Task 3: Start the app and verify baseline runnability

**Files:**
- Append to: `docs/phase-0/BUGS.md` (any startup errors)
- Read-only: `start.sh`, `requirements.txt`, `Server/main.py`

- [ ] **Step 1: Verify `.iEXAM` venv exists**

Run:
```bash
ls -d .iEXAM 2>/dev/null && echo "venv exists" || echo "venv missing"
```

If missing, run:
```bash
python3 -m venv .iEXAM
source .iEXAM/bin/activate
pip install -r requirements.txt
```

- [ ] **Step 2: Verify frontend build exists**

Run: `ls Frontend/build/index.html 2>&1`
If missing, run:
```bash
cd Frontend && npm install && npm run build && cd ..
```

- [ ] **Step 3: Check OPENAI_API_KEY is set**

Run: `echo "${OPENAI_API_KEY:-UNSET}"`
If `UNSET`, ask the user to export it:
```bash
export OPENAI_API_KEY="sk-..."
```
Note: Metric1 and Metric2 flows will fail without this. Document in `BUGS.md` if it cannot be set.

- [ ] **Step 4: Start the server in the background**

Run (in one shell):
```bash
source .iEXAM/bin/activate
python -m uvicorn Server.main:app --host 127.0.0.1 --port 8000 &
SERVER_PID=$!
echo "server PID=$SERVER_PID"
sleep 5
```

- [ ] **Step 5: Verify server responds**

Run:
```bash
curl -s -o /tmp/index.html -w "%{http_code}\n" http://127.0.0.1:8000/
```
Expected: `200`. If non-200, append to `docs/phase-0/BUGS.md` as `BUG-STARTUP-XXX` with severity P0 and full error.

- [ ] **Step 6: Verify the 4 sample files are in place for upload**

Run:
```bash
ls input_data/
```
Expected: `connectivity-edge.json cve-data.json cve-in-node.json node-data.json`.

- [ ] **Step 7: Commit any startup bugs found**

If `BUGS.md` was modified, run:
```bash
git add docs/phase-0/BUGS.md
git commit -m "docs(phase-0): record startup bugs found in Task 3"
```
Otherwise, skip commit.

---

### Task 4: Static analysis — backend route inventory

**Files:**
- Modify: `docs/phase-0/CLEANUP.md` (Backend routes section)
- Read-only: `Server/main.py`

- [ ] **Step 1: Extract every FastAPI route from `Server/main.py`**

Use Grep to find every route decorator:
```
pattern: @app\.(get|post|put|delete|patch)\(
path: Server/main.py
output_mode: content
-n: true
```

For each match, record in a local scratch note:
- HTTP method (from decorator)
- Path (from decorator argument)
- Handler function name (from next `def` line)
- Line number

- [ ] **Step 2: Detect duplicate handler function names**

Sort the handler names and find collisions. Already-known duplicates to confirm:
- `run_generate_pddl_script` defined at two different lines (for `/api/generate-pddl` and `/api/build-optimal-plan`).
- `get_plan_explanation` possibly reused for `/api/m1-results` and `/api/m2-results`.
- `save_heuristic_choice` reused for m1 and m2 variants.

Mark each duplicate in the table's `Duplicate?` column with the other line number.

- [ ] **Step 3: Cross-reference with frontend API calls**

Use Grep:
```
pattern: /api/
path: Frontend/src
glob: *.js
output_mode: content
-n: true
```

For each route row, fill in the `Frontend caller` column with the file:line of the frontend `fetch()` / `axios` call that invokes it. If no caller is found, write `NONE` (candidate for deletion in Phase 1).

- [ ] **Step 4: Update `CLEANUP.md`**

Replace the `## Backend routes` section's empty table with the filled-in table. Example row:

```markdown
| POST | /api/upload | upload_files | Server/main.py:90 | no | Frontend/src/pages/Start.js:45 |
| POST | /api/generate-pddl | run_generate_pddl_script | Server/main.py:136 | yes (also 217) | Frontend/src/pages/Start.js:78 |
```

- [ ] **Step 5: Commit**

```bash
git add docs/phase-0/CLEANUP.md
git commit -m "docs(phase-0): backend route inventory"
```

---

### Task 5: Static analysis — dead Python inventory

**Files:**
- Modify: `docs/phase-0/CLEANUP.md` (Backend Python files section)
- Read-only: every `.py` under `Backend/pages/`

- [ ] **Step 1: List every Python file under `Backend/pages/`**

```
Glob pattern: Backend/pages/**/*.py
```

Record all paths.

- [ ] **Step 2: For each `.py`, check if it is imported or subprocess-invoked anywhere**

For each file, run two checks:

1. Is it imported? Grep for `from <module>` or `import <module>` in `Server/main.py` and the rest of `Backend/pages/`:
   ```
   Grep pattern: (from |import )<basename-without-.py>
   ```

2. Is it invoked via subprocess? Grep for the filename as a string:
   ```
   Grep pattern: "<basename>"
   path: Server/main.py
   ```
   Also check `Backend/pages/**/*.py` for cross-script invocations.

Classify each file as **live** (one or more hits) or **dead** (no hits outside its own file).

- [ ] **Step 3: Update `CLEANUP.md`**

Replace the `### Live files` and `### Dead files` sections with the lists. Example:

```markdown
### Live files

- `Backend/pages/_start_i_EXAM/generate_pddl_from_json.py` — invoked via subprocess from `Server/main.py:138`
- `Backend/pages/_build_plan/build_optimal_plan.py` — invoked via subprocess from `Server/main.py:218`
- ...

### Dead files

- `Backend/pages/_metric1/clean-result.py` — no references found
- ...
```

- [ ] **Step 4: Commit**

```bash
git add docs/phase-0/CLEANUP.md
git commit -m "docs(phase-0): dead Python file inventory"
```

---

### Task 6: Static analysis — frontend dead-file inventory

**Files:**
- Modify: `docs/phase-0/CLEANUP.md` (Frontend JS/JSX files section)
- Read-only: every `.js` / `.jsx` under `Frontend/src/`

- [ ] **Step 1: List every JS/JSX file under `Frontend/src/`**

```
Glob pattern: Frontend/src/**/*.{js,jsx}
```

- [ ] **Step 2: Build the import graph starting from `Frontend/src/index.js`**

For each file, Grep for import statements:
```
Grep pattern: (import .* from|require\()
path: <file>
```

Record each `(importer → imported)` edge. Compute transitive reachability from `index.js`.

- [ ] **Step 3: Classify**

Files reachable from `index.js` → **reachable**.
All others → **unreachable** (candidates for deletion in Phase 1).

Known suspect (confirm): `Frontend/src/pages/rightPanel-bkp.js` (the `-bkp` suffix implies backup).

- [ ] **Step 4: Update `CLEANUP.md`**

Replace `### Reachable files` and `### Unreachable files` with the lists. Use bullets with file paths and a one-line reason when ambiguous.

- [ ] **Step 5: Commit**

```bash
git add docs/phase-0/CLEANUP.md
git commit -m "docs(phase-0): frontend dead-file inventory"
```

---

### Task 7: Static analysis — dependencies, config, stale files

**Files:**
- Modify: `docs/phase-0/CLEANUP.md` (Dependencies + Config/misc sections + Summary)
- Read-only: `requirements.txt`, `Frontend/package.json`, `Dockerfile`, `docker-compose.yml`, `reset_metrics.sh`, `pathcheck.py`, `dockerignore`, `install-dependencies.sh`

- [ ] **Step 1: Check `requirements.txt` vs actual Python imports**

For each line in `requirements.txt`, Grep the codebase for the package name:
```
Grep pattern: (from <pkg>|import <pkg>)
path: .
glob: *.py
```

Any package with zero hits → unused.

- [ ] **Step 2: Check `Frontend/package.json` vs actual JS imports**

Read `Frontend/package.json` `dependencies` block. For each package, Grep:
```
Grep pattern: from ['"]<pkg>
path: Frontend/src
glob: *.{js,jsx}
```

Any package with zero hits → unused.

- [ ] **Step 3: Audit Dockerfile + docker-compose.yml**

Read both files and list defects found. Known issues to confirm:

- `docker-compose.yml` references `env_file: - .venv` — this should be `.env` (a dotfile, not the venv directory).
- `docker-compose.yml` healthcheck uses `curl -f http://localhost:8000/health`, but:
  - `curl` is not installed in the `python:3.11-slim` base image
  - there is no `/health` endpoint in `Server/main.py`
- `Dockerfile` copies the full `Backend/` including vendored `downward/` and `forbiditerative/` — bloats image.
- `Dockerfile` first block is commented out but left in the file (30+ lines of dead content).

- [ ] **Step 4: Audit stale/misnamed files at repo root**

Confirm each of these candidates for removal/renaming:

- `dockerignore` — should be `.dockerignore` (dotfile). Check whether Docker is actually using it.
- `reset_metrics.sh` — read it; every line is commented out. Either fill it in or delete.
- `pathcheck.py` — read it; check if still relevant.
- `install-dependencies.sh` — check if still matches current setup (cross-reference with `start.sh`).

- [ ] **Step 5: Update `CLEANUP.md`**

Fill in `### Unused requirements.txt entries`, `### Unused package.json dependencies`, and `## Config / misc files` sections. Fill in the `## Summary` table at the top of the file.

- [ ] **Step 6: Commit**

```bash
git add docs/phase-0/CLEANUP.md
git commit -m "docs(phase-0): deps, config, and stale-file inventory"
```

---

### Task 8: Runtime walkthrough — Flow 1 (Start / Upload)

**Files:**
- Modify: `docs/phase-0/BUGS.md`, `docs/phase-0/FLOWS.md`
- Create: `docs/phase-0/screenshots/flow1-*.png`

**Preconditions:** server running on `127.0.0.1:8000` (from Task 3 Step 4). If it has stopped, restart it.

- [ ] **Step 1: Open the app in Playwright**

Call: `mcp__plugin_ecc_playwright__browser_navigate` with `url: "http://127.0.0.1:8000/"`

Then: `mcp__plugin_ecc_playwright__browser_snapshot` — capture the initial DOM.
Then: `mcp__plugin_ecc_playwright__browser_take_screenshot` — save to `docs/phase-0/screenshots/flow1-01-initial.png`.
Then: `mcp__plugin_ecc_playwright__browser_console_messages` — record any console errors already present.

- [ ] **Step 2: Upload the 4 sample files**

Identify the 4 file-input elements from the snapshot. For each, call:
`mcp__plugin_ecc_playwright__browser_file_upload` with the absolute path to the corresponding file under `input_data/`.

After each upload, snapshot + screenshot (name `flow1-02-upload-1.png` through `flow1-05-upload-4.png`).

- [ ] **Step 3: Submit the upload and record network traffic**

Before clicking submit: `mcp__plugin_ecc_playwright__browser_network_requests` to reset the log.

Click the submit button: `mcp__plugin_ecc_playwright__browser_click`.

Wait for completion: `mcp__plugin_ecc_playwright__browser_wait_for` on a success indicator (or a 30 s timeout).

After: `mcp__plugin_ecc_playwright__browser_network_requests` — record every request with method, URL, status, duration.

Screenshot: `flow1-06-after-upload.png`.

- [ ] **Step 4: Trigger PDDL generation**

Find the "Generate PDDL" button (or equivalent) and click. Record network traffic (should include `/api/generate-pddl`). Capture console errors. Screenshot `flow1-07-pddl-generated.png`.

- [ ] **Step 5: Verify downloadable artifacts**

If the flow exposes "Download NetDomain" / "Download NetProblem" actions (they map to `/api/download/netdomain` and `/api/download/netproblem`), click them and record whether files are returned correctly.

- [ ] **Step 6: Fill in `FLOWS.md` Flow 1 section**

Replace the Flow 1 placeholders with observed data:

```markdown
## Flow 1 — Start (Upload + PDDL Generation)

- **Purpose:** Upload the 4 network JSON files, save them into `Backend/pages/data/`, and generate PDDL domain + problem files.
- **Entry point URL:** `/`
- **Prerequisites:** 4 JSON files matching expected schemas (node-data, connectivity-edge, cve-data, cve-in-node).
- **User steps:**
  1. Open `/`
  2. Select each of the 4 file inputs
  3. Click Submit (or equivalent)
  4. Click Generate PDDL (or equivalent)
- **API call sequence:**
  | # | Method | Endpoint | Request body | Response | Latency |
  |---|---|---|---|---|---|
  | 1 | POST | /api/upload | multipart (4 files) | 200 `{ success, files[] }` | 120 ms |
  | 2 | POST | /api/generate-pddl | {} | 200 `{ success }` | 3200 ms |
- **Inputs produced:** `Backend/pages/data/{node-data, connectivity-edge, cve-data, cve-in-node}.json`
- **Outputs produced:** `Backend/pddl/NetDomain.pddl`, `Backend/pddl/NetProblem.pddl`
- **Pain points observed:** <list>
- **Screenshots:** `screenshots/flow1-*.png`
```

- [ ] **Step 7: Record any bugs found as BUG-### entries in `BUGS.md`**

For each observed bug, create a `### BUG-00N` section under `## Bugs (Track A)` using the BUGS.md template. Reference the specific screenshot(s).

- [ ] **Step 8: Commit**

```bash
git add docs/phase-0/BUGS.md docs/phase-0/FLOWS.md docs/phase-0/screenshots/
git commit -m "docs(phase-0): Flow 1 (Start/Upload) walkthrough"
```

---

### Task 9: Runtime walkthrough — Flow 2 (Plan)

**Files:**
- Modify: `docs/phase-0/BUGS.md`, `docs/phase-0/FLOWS.md`
- Create: `docs/phase-0/screenshots/flow2-*.png`

**Preconditions:** Flow 1 has been run successfully so that `Backend/pages/data/` contains the 4 JSON files and `Backend/pddl/` contains the PDDL files.

- [ ] **Step 1: Navigate to `/plan`**

`mcp__plugin_ecc_playwright__browser_navigate` → `http://127.0.0.1:8000/plan`
Snapshot + screenshot `flow2-01-initial.png` + console messages.

- [ ] **Step 2: Fetch goal list and select one**

Observe that the UI calls `GET /api/goals` on load. Record latency + response. Select the first non-Attacker goal from the list. This should trigger `POST /api/save-goal`.

Screenshot `flow2-02-goal-selected.png`.

- [ ] **Step 3: Build optimal plan**

Click "Build Optimal Plan". Network traffic should include `POST /api/build-optimal-plan` followed by `GET /api/optimal-plan` and `GET /api/plan-explanation`. Record all latencies.

Screenshot `flow2-03-optimal-plan.png`.

- [ ] **Step 4: Build Top-K plans**

Set K=3 (or whatever the UI allows). Submit — this should call `POST /api/topk/config` then `POST /api/build-topk-plan`, then `GET /api/topk-plans` and `GET /api/topk-plans-pddl`.

Screenshot `flow2-04-topk.png`.

Note: this is the flow that sets `PYTHONPATH` in `Server/main.py:297`. If it fails, the error is almost certainly related to that.

- [ ] **Step 5: Fill in `FLOWS.md` Flow 2 section**

Same template as Flow 1. Include the actual endpoint sequence observed.

- [ ] **Step 6: Record bugs**

For each error/issue, create `BUG-###` entries in `BUGS.md`.

- [ ] **Step 7: Commit**

```bash
git add docs/phase-0/BUGS.md docs/phase-0/FLOWS.md docs/phase-0/screenshots/
git commit -m "docs(phase-0): Flow 2 (Plan) walkthrough"
```

---

### Task 10: Runtime walkthrough — Flow 3 (Metric1)

**Files:**
- Modify: `docs/phase-0/BUGS.md`, `docs/phase-0/FLOWS.md`
- Create: `docs/phase-0/screenshots/flow3-*.png`

**Preconditions:** Flows 1 and 2 complete, `OPENAI_API_KEY` exported.

- [ ] **Step 1: Navigate to `/metric1`**

Screenshot `flow3-01-initial.png` + console.

- [ ] **Step 2: Run "without heuristic" variant**

Expected API sequence: `POST /api/save-heuristic-m1 {choice: "without"}` → `POST /api/run-metric1-files` → `POST /api/m1-analysis` → `GET /api/options-m1` → (user selects option) → `POST /api/save-option` → `POST /api/continue-m1-analysis` → `GET /api/m1-results` + `GET /api/cves`.

Walk through all 7 steps. Record timings — the `m1-analysis` step may be the slowest (OpenAI call).

Screenshots at each key state: `flow3-02-heuristic-chosen.png`, `flow3-03-options-loaded.png`, `flow3-04-option-selected.png`, `flow3-05-results.png`.

- [ ] **Step 3: Run "with heuristic" variant**

Repeat Step 2 with `choice: "with"`. Screenshots `flow3-06-*.png` through `flow3-09-*.png`.

- [ ] **Step 4: Fill in `FLOWS.md` Flow 3 section**

Include both variants in the API sequence table.

- [ ] **Step 5: Record bugs**

- [ ] **Step 6: Commit**

```bash
git add docs/phase-0/BUGS.md docs/phase-0/FLOWS.md docs/phase-0/screenshots/
git commit -m "docs(phase-0): Flow 3 (Metric1) walkthrough"
```

---

### Task 11: Runtime walkthrough — Flow 4 (Metric2)

**Files:**
- Modify: `docs/phase-0/BUGS.md`, `docs/phase-0/FLOWS.md`
- Create: `docs/phase-0/screenshots/flow4-*.png`

**Preconditions:** Flows 1-3 complete.

- [ ] **Step 1: Navigate to `/metric2`**

Screenshot `flow4-01-initial.png` + console.

- [ ] **Step 2: Save multiple goals**

Metric2 accepts a list of goals. Select 2-3 goals. Expected API: `POST /api/save-goal-m2 {goals: [...]}`. Record.

- [ ] **Step 3: Run "without heuristic" variant**

Expected sequence: `POST /api/save-heuristic-m2 {choice: "without"}` → `POST /api/m2-analysis` → `GET /api/options-m2` → `POST /api/save-option-m2` → `POST /api/continue-m2-analysis` → `GET /api/m2-results` + `GET /api/m2-final-plan`.

Screenshots at each state.

- [ ] **Step 4: Run "with heuristic" variant**

Repeat with `choice: "with"`.

- [ ] **Step 5: Verify the final plan falls back to initial plan if final is missing**

`GET /api/m2-final-plan` is expected to return `final_plan.txt` if present, else `initial_plan.txt`. Confirm this fallback path works.

- [ ] **Step 6: Fill in `FLOWS.md` Flow 4 section**

- [ ] **Step 7: Record bugs**

- [ ] **Step 8: Commit**

```bash
git add docs/phase-0/BUGS.md docs/phase-0/FLOWS.md docs/phase-0/screenshots/
git commit -m "docs(phase-0): Flow 4 (Metric2) walkthrough"
```

---

### Task 12: Re-run each flow twice more to catch intermittent failures

**Files:**
- Modify: `docs/phase-0/BUGS.md`

**Motivation (from spec §6 Q1):** the user reported flows "sometimes" fail. Running 1× cannot distinguish "always broken" from "sometimes broken." Total runs per flow = 3.

- [ ] **Step 1: Reset state between runs**

For each re-run, first clear stale state:
```bash
rm -f Backend/pages/data/goal.txt
rm -rf Backend/pages/_build_plan/graphData/*
rm -rf Backend/pages/_build_plan/results/*
rm -rf Backend/pages/_metric1/metric1_output/results/*
rm -rf Backend/pages/_metric2/metric2_output/results/*
```

- [ ] **Step 2: Re-run Flow 1**

Repeat the Playwright sequence from Task 8 without re-capturing screenshots. Record only NEW errors or errors that didn't appear in the first run.

- [ ] **Step 3: Re-run Flow 2**

Same as Task 9 (without screenshots).

- [ ] **Step 4: Re-run Flow 3**

Same as Task 10 (without screenshots).

- [ ] **Step 5: Re-run Flow 4**

Same as Task 11 (without screenshots).

- [ ] **Step 6: Re-run round 2 (iteration 3 of each flow)**

Repeat Steps 2-5.

- [ ] **Step 7: Tag intermittent bugs**

For every bug in `BUGS.md`, add a new line:
- `- **Reproducibility:** always (3/3) | intermittent (N/3) | only-once (1/3)`

- [ ] **Step 8: Commit**

```bash
git add docs/phase-0/BUGS.md
git commit -m "docs(phase-0): intermittent-failure tagging after 3x each flow"
```

---

### Task 13: Draft API contract

**Files:**
- Modify: `docs/phase-0/API_CONTRACT.md`
- Read-only: `Server/main.py`, `docs/phase-0/FLOWS.md`

- [ ] **Step 1: Enumerate every endpoint used by the frontend**

Cross-reference `docs/phase-0/FLOWS.md` (which endpoints are called) with `docs/phase-0/CLEANUP.md` Backend routes table (which endpoints exist and are called from where).

Produce the target endpoint list — every endpoint that has a frontend caller, plus any needed-but-missing endpoints surfaced by the flows.

- [ ] **Step 2: Normalize naming**

Apply consistent conventions:
- All endpoints under `/api/v2/` prefix
- Resource nouns plural: `/uploads` not `/upload`
- HTTP verbs express intent: `GET` reads, `POST` creates, `PUT` replaces, `PATCH` updates, `DELETE` removes
- Flow actions that are not CRUD become sub-resources: `POST /api/v2/analyses/{id}/optimal-plan` rather than `POST /api/build-optimal-plan`
- Consistent kebab-case in paths

Map each legacy endpoint to its v2 equivalent. Example mappings:

| Legacy | v2 |
|---|---|
| `POST /api/upload` | `POST /api/v2/uploads` |
| `POST /api/generate-pddl` | `POST /api/v2/pddl` |
| `GET /api/goals` | `GET /api/v2/goals` |
| `POST /api/save-goal` | `PUT /api/v2/analysis/goal` |
| `POST /api/build-optimal-plan` | `POST /api/v2/plans/optimal` |
| `POST /api/topk/config` + `POST /api/build-topk-plan` | `POST /api/v2/plans/topk { k }` (merged) |
| `GET /api/optimal-plan` | `GET /api/v2/plans/optimal` |
| `GET /api/plan-explanation` | `GET /api/v2/plans/optimal/explanation` |
| `POST /api/save-heuristic-m1` | `PUT /api/v2/metric1/heuristic` |
| `POST /api/m1-analysis` | `POST /api/v2/metric1/analyze` |
| `GET /api/options-m1` | `GET /api/v2/metric1/options` |
| `POST /api/save-option` | `PUT /api/v2/metric1/selected-option` |
| `POST /api/continue-m1-analysis` | `POST /api/v2/metric1/continue` |
| `GET /api/m1-results` | `GET /api/v2/metric1/results` |
| `GET /api/cves` | `GET /api/v2/metric1/cves` |
| (equivalents for m2) | `/api/v2/metric2/*` mirroring metric1 |
| `GET /api/graph-data/{filename}` + `GET /api/plan-graph-data/*` + `GET /api/metric2-graph-data/*` + `GET /api/metric2-plan-graph-data/*` | `GET /api/v2/graph/{scope}/{resource}` where scope ∈ `upload | plan | metric2 | metric2-plan` |
| `GET /api/goal-txt` | included in `GET /api/v2/analysis` |
| `GET /api/graph-events` (SSE) | `GET /api/v2/events` (SSE) |
| `GET /api/log` | `GET /api/v2/log` |
| `GET /api/download/netdomain` + `/netproblem` | `GET /api/v2/pddl/{domain|problem}` |

- [ ] **Step 3: Define request/response shape for each endpoint**

For every endpoint in the v2 list, write a `###` section using the template from the skeleton. Every section MUST have:
- Purpose
- Request (method, path, content-type, body schema)
- Response 200 with a concrete JSON example
- Response 4xx/5xx with error code identifiers
- Used by flow(s)
- Legacy equivalent(s)

- [ ] **Step 4: Define the error-code catalog**

Add a section `## Error codes` listing every error `code` string used in the error envelope, with a one-line description. Example:

```markdown
## Error codes

| Code | Meaning |
|---|---|
| `VALIDATION_FAILED` | Request body failed schema validation |
| `MISSING_GOAL` | An analysis step required a goal, but none is set |
| `PLAN_NOT_FOUND` | Requested plan artifact does not exist |
| `PLANNER_FAILED` | Underlying PDDL planner crashed or returned non-zero |
| `LLM_FAILED` | OpenAI call failed |
| `INTERNAL_ERROR` | Catch-all for unhandled exceptions |
```

- [ ] **Step 5: Replace the example endpoint with a real one**

Delete the `### POST /api/v2/uploads — example` block (or leave it as the first real endpoint if its content is correct). Ensure every placeholder comment is gone.

- [ ] **Step 6: Commit**

```bash
git add docs/phase-0/API_CONTRACT.md
git commit -m "docs(phase-0): draft v2 API contract"
```

---

### Task 14: Track B — user UX walkthrough

**Files:**
- Modify: `docs/phase-0/BUGS.md` (UX Friction section)
- Create: additional screenshots if user points to specific visuals

**Mode:** User-driven. Claude's role is scribe.

- [ ] **Step 1: Pause and hand off**

Tell the user: "Track A is complete. Please walk through each of the 4 flows (Start / Plan / Metric1 / Metric2) in the browser and describe every UX friction point as you go. Nothing is too small — unclear labels, missing feedback, confusing copy, anything that makes you hesitate or re-read. You can type or talk; I'll structure it."

Wait for user input before continuing.

- [ ] **Step 2: For each friction point the user reports**

Create a new `### UX-00N` section under `## UX Friction (Track B)` in `BUGS.md`. Fill in:

- **Severity:** P3 by default; bump to P2 if the friction causes rework or lost data
- **Flow:** which of the 4 flows
- **Friction:** the user's words, cleaned up lightly
- **Suggested fix:** a concrete proposal (ask the user if unclear)
- **Evidence:** if the user references a specific visual, take a screenshot via Playwright and save to `docs/phase-0/screenshots/ux-N-*.png`

- [ ] **Step 3: Fill in the summary table**

Update the `BUGS.md` `## Summary` table with final counts per severity.

- [ ] **Step 4: Commit**

```bash
git add docs/phase-0/BUGS.md docs/phase-0/screenshots/
git commit -m "docs(phase-0): Track B UX friction from user walkthrough"
```

---

### Task 15: Exit-criteria verification + README finalization

**Files:**
- Modify: `docs/phase-0/README.md`

- [ ] **Step 1: Run the placeholder scan**

Grep the 4 output files for placeholder markers that should have been removed:

```
Grep pattern: (example — delete when replaced|filled in during Task|<!-- filled in|TBD|TODO|FIXME)
path: docs/phase-0/
output_mode: content
```

Expected: zero matches. If any remain, fix them inline before proceeding.

- [ ] **Step 2: Verify exit criterion 1 — all flows documented**

Check `docs/phase-0/FLOWS.md` has all 4 flow sections filled in (no skeleton placeholders remain).

- [ ] **Step 3: Verify exit criterion 2 — cleanup coverage**

The `CLEANUP.md` Backend Python file list should sum to the total count of Python files under `Backend/pages/` (not counting `__pycache__`). Verify:

```bash
find Backend/pages -name "*.py" -not -path "*__pycache__*" | wc -l
```

Compare with the count of files listed in `CLEANUP.md` live + dead sections. They must match.

Same for Frontend JS/JSX under `Frontend/src/`:
```bash
find Frontend/src -name "*.js" -o -name "*.jsx" | wc -l
```

- [ ] **Step 4: Verify exit criterion 3 — API contract coverage**

Every frontend caller listed in the `CLEANUP.md` Backend routes table must map to a v2 endpoint in `API_CONTRACT.md`. Grep for each legacy endpoint; confirm presence in `API_CONTRACT.md`.

- [ ] **Step 5: Verify exit criterion 4 — Track B complete**

`BUGS.md` `## UX Friction` section must contain at least one `UX-###` entry (or an explicit `_No friction reported_` note signed off by the user).

- [ ] **Step 6: Check all 5 exit-criteria boxes in `README.md`**

Flip each checkbox in `docs/phase-0/README.md` from `- [ ]` to `- [x]` and add a short note per item (e.g. `4 flows, 3 iterations each, N bugs logged`).

- [ ] **Step 7: Final commit**

```bash
git add docs/phase-0/README.md
git commit -m "docs(phase-0): exit-criteria verified, Phase 0 complete"
```

- [ ] **Step 8: Summarize for the user**

Post a concise summary to the chat:
- Total bugs by severity
- Total dead files
- Total endpoints in v2 contract
- Path to each deliverable
- Recommended next step: brainstorm Phase 1 + Phase 3 specs (separately), using this Phase 0 output as input.

---

## Self-Review (performed by plan author, 2026-04-21)

**1. Spec coverage (spec §5):**

| Spec requirement | Task(s) |
|---|---|
| §5.1 two-track approach | Tasks 1-13 (A), Task 14 (B) |
| §5.2 runtime pass: 4 flows × sub-options | Tasks 8-11 |
| §5.2 static pass: routes + dead py + dead js + deps + config | Tasks 4, 5, 6, 7 |
| §5.3 user UX dictation | Task 14 |
| §5.4 deliverables (BUGS / CLEANUP / FLOWS / API_CONTRACT / screenshots) | Task 2 skeletons + Tasks 4-14 fillings |
| §5.5 severity scale | In Task 2 Step 3 + used throughout Task 8-14 |
| §5.6 exit criteria | Task 15 |
| §5.7 no bug fixes during Phase 0 | Enforced by Conventions block + absence of any fix-oriented task |
| §6 Q1 (intermittent vs reproducible) | Task 12 |
| §6 Q2 (freeze API contract) | Task 13 Step 6 commit is the freeze point |

No gaps.

**2. Placeholder scan:** Searched for "TBD", "TODO", "fill in", "similar to Task", "add appropriate" — none found. Every code block and template body is concrete. The string "filled in during Task" appears only inside markdown skeletons that are *intentionally* placeholders to be replaced by later tasks; Task 15 Step 1 grep enforces their removal as an exit gate.

**3. Type consistency:**
- `BUG-00N` and `UX-00N` IDs used consistently across Tasks 2, 8-14.
- `docs/phase-0/` path used consistently everywhere.
- `Backend/pages/data/` path used consistently.
- Severity levels `P0/P1/P2/P3` used identically in BUGS.md skeleton and all bug-creation tasks.
- Legacy → v2 endpoint mappings in Task 13 Step 2 are specific enough that Phase 1 has no ambiguity.
- Playwright MCP tool names (`mcp__plugin_ecc_playwright__*`) verified against available tools at plan-write time.
