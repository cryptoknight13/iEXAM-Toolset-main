# CLEANUP.md — i-EXAM Phase 0 Findings

All findings are advisory for Phase 1. Do not delete anything during Phase 0.

## Summary

| Category | Count |
|---|---|
| Duplicate handler-name groups (covering 13 of 37 routes) | 6 |
| Dead routes | 1 |
| Dead Python files | 3 (+ 4 suspected) |
| Dead JS/JSX files | 3 (+ 1 dead CSS, 1 dead PNG) |
| Unused pip deps | 0 |
| Unused npm deps | 1 (`react-draggable`) |
| Stale / broken scripts | 4 |
| Mis-named config files | 1 (`dockerignore` → `.dockerignore`) |

See the bottom of this file for the full roll-up.

---

## Backend routes (from Task 4)

All 37 routes live in `Server/main.py`. Six handler names are reused across multiple routes (Python silently lets the later definitions shadow the earlier function name; FastAPI still binds each route correctly because the decorator captures the function before the next definition shadows the symbol — but this hurts readability, lints, and stack traces). One route has no frontend caller. One handler is misnamed (copy-paste bug).

### Route table

| Method | Path | Handler | File:Line | Duplicate name? | Frontend caller(s) |
|---|---|---|---|---|---|
| GET | `/` | `serve_index` | `Server/main.py:69` | — | browser direct |
| GET | `/api/log` | `get_log` | `Server/main.py:77` | — | `Logs.js:14`, `rightPanel-bkp.js:11` (dead file) |
| POST | `/api/upload` | `upload_files` | `Server/main.py:89` | — | `Start.js:32` |
| POST | `/api/generate-pddl` | `run_generate_pddl_script` | `Server/main.py:135` | **dup #1a** | `Start.js:49` |
| GET | `/api/download/netdomain` | `download_netdomain` | `Server/main.py:151` | — | `Start.js:128` |
| GET | `/api/download/netproblem` | `download_netproblem` | `Server/main.py:162` | — | `Start.js:134` |
| GET | `/api/goals` | `get_goals` | `Server/main.py:172` | — | `GoalDropdown.js:3`, `InitialGoalSelection.js:3` |
| POST | `/api/save-goal` | `save_goal` | `Server/main.py:194` | — | `GoalDropdown.js:62`, `YourParentComponent.jsx:9` |
| POST | `/api/build-optimal-plan` | `run_generate_pddl_script` | `Server/main.py:215` | **dup #1b** | `Plan.js:47`, `GeneratePlan.js:18`, `YourParentComponent.jsx:22` |
| GET | `/api/optimal-plan` | `get_optimal_plan` | `Server/main.py:244` | — | `Plan.js:54`, `GeneratePlan.js:24`, `Metric1_Components/RightPanel.js:9`, `Metric2_Components/RightPanel.js:9` |
| GET | `/api/plan-explanation` | `get_plan_explanation` | `Server/main.py:256` | **dup #2a** | `Plan.js:55`, `GeneratePlan.js:25` |
| POST | `/api/topk/config` | `topk_config` | `Server/main.py:270` | — | `Plan.js:90`, `TopKControls.js:23` |
| POST | `/api/build-topk-plan` | `build_topk_plan` | `Server/main.py:284` | — | `Plan.js:98`, `TopKControls.js:31` |
| GET | `/api/topk-plans` | `get_topk_explanations` | `Server/main.py:334` | — | `Plan.js:105`, `TopKControls.js:36` |
| GET | `/api/topk-plans-pddl` | `get_topk_plan` | `Server/main.py:357` | — | `Plan.js:106` |
| GET | `/api/graph-data/{filename}` | `get_graph_data` | `Server/main.py:380` | — | `AttackGraph.jsx:45`, `AttackGraphM1.jsx:45`, `AttackGraphM2.jsx:46` |
| GET | `/api/plan-graph-data/{filename}` | `get_plan_graph_data` | `Server/main.py:393` | — | `AttackGraph.jsx:67`, `AttackGraphM1.jsx:67` |
| GET | `/api/metric2-graph-data/{filename}` | `get_metric2_graph_data` | `Server/main.py:407` | — | **none — dead route** |
| GET | `/api/metric2-plan-graph-data/{filename}` | `get_metric2_plan_graph_data` | `Server/main.py:421` | — | `AttackGraphM2.jsx:68` |
| GET | `/api/goal-txt` | `get_goal_txt` | `Server/main.py:435` | — | `Metric1.js:44`, `Metric2.js:32`, `DisplayGoal.js:10`, `AttackGraph.jsx:319`, `AttackGraphM1.jsx:323`, `AttackGraphM2.jsx:320` |
| GET | `/api/optimal-plan-json` | `get_optimal_plan_json` | `Server/main.py:444` | — | `Metric1.js:50`, `Metric2.js:38` |
| POST | `/api/run-metric1-files` | `run_metric1_files` | `Server/main.py:455` | — | `Metric1.js:66` |
| POST | `/api/save-heuristic-m1` | `save_heuristic_choice` | `Server/main.py:470` | **dup #3a** | `Metric1_Components/Heuristics.js:8` |
| POST | `/api/m1-analysis` | `run_m1_analysis` | `Server/main.py:486` | — | `Metric1.js:89` |
| GET | `/api/options-m1` | `get_options` | `Server/main.py:522` | **dup #4a** | `Metric1_Components/Options.js:16` |
| POST | `/api/save-option` | `save_option` | `Server/main.py:531` | **dup #5a** | `Metric1_Components/Options.js:61` |
| POST | `/api/continue-m1-analysis` | `continue_m1_analysis` | `Server/main.py:543` | **dup #6a** | `Metric1_Components/Options.js:85` |
| GET | `/api/m1-results` | `get_plan_explanation` | `Server/main.py:586` | **dup #2b** | `Metric1_Components/Results.js:9`, `Metric1_Components/Options.js:107` |
| GET | `/api/cves` | `get_cves` | `Server/main.py:598` | — | `Metric1.js:106` |
| POST | `/api/save-goal-m2` | `save_goal_m2` | `Server/main.py:611` | — | `InitialGoalSelection.js:71`, `YourParentComponentM2.jsx:9` |
| POST | `/api/save-heuristic-m2` | `save_heuristic_choice` | `Server/main.py:657` | **dup #3b** | `Metric2_Components/Heuristics.js:8` |
| POST | `/api/m2-analysis` | `run_m2_analysis` | `Server/main.py:671` | — | `Metric2.js:59`, `YourParentComponentM2.jsx:22` |
| GET | `/api/options-m2` | `get_options` | `Server/main.py:730` | **dup #4b** | `Metric2_Components/Options.js:17` |
| POST | `/api/save-option-m2` | `save_option` | `Server/main.py:739` | **dup #5b** | `Metric2_Components/Options.js:62` |
| POST | `/api/continue-m2-analysis` | `continue_m1_analysis` ⚠️ | `Server/main.py:751` | **dup #6b — MISNAMED** | `Metric2.js:82`, `Metric2_Components/Options.js:86` |
| GET | `/api/m2-results` | `get_plan_explanation` | `Server/main.py:791` | **dup #2c** | `Metric2_Components/Results.js:9` |
| GET | `/api/m2-final-plan` | `get_m2_final_plan` | `Server/main.py:803` | — | `Metric2_Components/RightPanel.js:9` |
| GET | `/api/graph-events` | `graph_events` | `Server/main.py:859` | — | `AttackGraph.jsx:89`, `AttackGraphM1.jsx:89`, `AttackGraphM2.jsx:90` |

### Duplicate handler-name groups

| # | Handler name | Defined at | Routes it serves | Severity |
|---|---|---|---|---|
| 1 | `run_generate_pddl_script` | `Server/main.py:136`, `:216` | `/api/generate-pddl`, `/api/build-optimal-plan` | Hygiene — names lie about what the handler does |
| 2 | `get_plan_explanation` | `Server/main.py:257`, `:587`, `:792` | `/api/plan-explanation`, `/api/m1-results`, `/api/m2-results` | Hygiene — three different result loaders share one name |
| 3 | `save_heuristic_choice` | `Server/main.py:471`, `:658` | `/api/save-heuristic-m1`, `/api/save-heuristic-m2` | Hygiene |
| 4 | `get_options` | `Server/main.py:523`, `:731` | `/api/options-m1`, `/api/options-m2` | Hygiene |
| 5 | `save_option` | `Server/main.py:532`, `:740` | `/api/save-option`, `/api/save-option-m2` | Hygiene |
| 6 | `continue_m1_analysis` | `Server/main.py:544`, `:752` | `/api/continue-m1-analysis`, `/api/continue-m2-analysis` | **Bug-adjacent** — second definition is the m2 handler but kept the m1 name. Logged as `BUG-CODE-001` in `BUGS.md`. |

### Dead routes

- `GET /api/metric2-graph-data/{filename}` (`Server/main.py:407`) — no frontend caller. `AttackGraphM2.jsx:46` uses `/api/graph-data/{filename}` (the M1/Plan route) and `/api/metric2-plan-graph-data/{filename}` for the plan layer. Recommend: delete in Phase 1, or repoint M2 to use it if there's an intended distinction.

### Hardcoded base URLs in frontend

- `Frontend/src/pages/PlanComponents/GoalDropdown.js:3` and `Frontend/src/pages/Metric2_Components/InitialGoalSelection.js:3` default `url` props to `http://localhost:8000/api/goals` and `http://localhost:8000/api/save-goal-m2`. Works under same-origin prod (FastAPI serves React) but breaks under any non-default deployment. Move to relative URLs in Phase 1/3.

---

## Backend Python files (from Task 5)

`Backend/pages/` contains 130 `.py` files. Most fall into one of three buckets: top-level orchestrators invoked via `subprocess.run()` from `Server/main.py`, helpers imported by those orchestrators, or copies of the PDDL grounder library shipped in four variants (one per metric × heuristic). Dead files are the exceptions, not the rule.

### Live — orchestrator scripts (invoked via `subprocess.run()` from `Server/main.py`)

| Script | Invoker | Notes |
|---|---|---|
| `_start_i_Exam/generate_pddl_from_json.py` | `Server/main.py:138` | **Path-case bug:** `Server/main.py:133` says `_start_i_EXAM` but the directory on disk is `_start_i_Exam`. Works on macOS (case-insensitive APFS), breaks on Linux. Logged as `BUG-CODE-002`. |
| `_build_plan/modify_goal.py` | `Server/main.py:202` | |
| `_build_plan/build_optimal_plan.py` | `Server/main.py:218` | |
| `_build_plan/build_explanation_for_plan.py` | `Server/main.py:225` | Adds `../handler` to `sys.path` to import `build_api`, `build_explanation`. |
| `_build_plan/build_topk_plan.py` | `Server/main.py:287` | Adds `../../forbiditerative` to `sys.path`. |
| `_build_plan/build_explanations_for_topk_plans.py` | `Server/main.py:320` | |
| `handler/generate_plan_to_data.py` | `Server/main.py:232` | |
| `handler/generate_multipleplan_to_data.py` | `Server/main.py:313` | |
| `handler/build_metric1_files.py` | `Server/main.py:457` | |
| `handler/build_metric2_files.py` | `Server/main.py:648` | |
| `handler/build_metric2_domain_problem.py` | `Server/main.py:641` | |
| `handler/pddl_option_m1.py` | `Server/main.py:512` | |
| `handler/pddl_option_m2.py` | `Server/main.py:701` | |
| `_metric1/build_metric1_main.py` | `Server/main.py:489` | |
| `_metric1/build_solutions_domain.py` | `Server/main.py:547` | |
| `_metric1/build_validation_file.py` | `Server/main.py:548` | |
| `_metric1/build_llm_for_explanations.py` | `Server/main.py:549` | |
| `_metric1/extract_cves.py` | `Server/main.py:571` | |
| `_metric2/generate_goal_pddl.py` | `Server/main.py:630` | |
| `_metric2/build_metric2_main.py` | `Server/main.py:674` | |
| `_metric2/generate_initial_plan_to_data.py` | `Server/main.py:715` | |
| `_metric2/generate_final_plan_to_data.py` | `Server/main.py:758` | |
| `_metric2/build_solutions_domain.py` | `Server/main.py:755` | |
| `_metric2/build_validation_file.py` | `Server/main.py:756` | |
| `_metric2/build_llm_for_explanations.py` | `Server/main.py:757` | |

### Live — helpers (imported by an orchestrator)

| Script | Imported by |
|---|---|
| `handler/build_api.py` | `_build_plan/build_explanation_for_plan.py:9`, `_build_plan/build_explanations_for_topk_plans.py:13`, `_metric2/build_metric2_main.py:12` |
| `handler/build_explanation.py` | `_build_plan/build_explanation_for_plan.py:8`, `_build_plan/build_explanations_for_topk_plans.py:12`, `_metric2/build_metric2_main.py:13` |
| `_metric1/utils.py` | `_metric1/build_metric1_main.py:18` and most `_metric1/build_*` files |
| `_metric1/build_helpers.py` | `_metric1/build_metric1_main.py:19`, `_metric1/build_validation_file.py:5` |
| `_metric1/build_llm_for_options.py` | `_metric1/build_metric1_main.py:20` |
| `_metric1/clean-result.py` | invoked as a subprocess by `_metric1/build_metric1_main.py:319` |
| `_metric2/utils.py` | `_metric2/build_metric2_main.py:9` and most `_metric2/build_*` files |
| `_metric2/build_helpers.py` | `_metric2/build_metric2_main.py:16`, `_metric2/build_validation_file.py:6` |
| `Metric1/{no,with}_heuristic/src/Metric1_Network_*_Heuristic.py` | `_metric1/build_metric1_main.py:16-17` (package import) |
| `Metric2/{no,with}_heuristic/src/Metric2_Network_*_Heuristic.py` | `_metric2/build_metric2_main.py:14-15` (package import) |

The four `Metric*/{no,with}_heuristic/src/` packages each pull in `Problem.py`, `Search.py`, `PDDLhelp.py`, `Explainer.py`, `Object_Counter.py`, `parsing.py`, `human_readable_chnages.py` (sic), and the full `grounder/` subpackage transitively. These ~50 files are **all live**, but ~80% of their content is duplicated across the four variants and is itself a copy of the PDDL grounder shipped with `Backend/forbiditerative/`. Phase 1 should consolidate to a single shared library.

### Dead files (no reference found anywhere)

| File | Evidence |
|---|---|
| `Backend/pages/_build_plan/build_validation_plan.py` | `grep -r "build_validation_plan"` returns zero hits across the entire repo. |
| `Backend/pages/handler/copy_network.py` | Self-runnable script; not invoked from `Server/main.py` or any other Python file. (Top-of-file constants suggest it was an early dev helper to seed `_metric2/graphData/` from `Backend/pages/data/`.) |
| `Backend/pages/_metric2/build_llm_for_options.py` | The only import is at `_metric2/build_metric2_main.py:17` and it is commented out. The `build_helpers.py:65` reference is also commented. The `_metric1/` sibling is live; only the m2 copy is dead. |

### Suspected-dead test fixtures (validate during Phase 1)

- `Backend/pages/_metric1/Metric1/{no,with}_heuristic/src/test.py` — both files. Single `print()` calls; not part of the package's public API.
- `Backend/pages/_metric2/Metric2/{no,with}_heuristic/src/test.py` — same pattern.

These four are fixture leftovers from the upstream planner library but are not referenced from any iEXAM code.

### Broken reference (causes silent runtime failure)

- `_metric2/build_metric2_main.py:159` does `clean_up_path = os.path.join(base_dir, 'clean-result.py')` (where `base_dir` is `_metric2/`), then `subprocess.run(['python3', clean_up_path], capture_output=True, text=True)`. But `_metric2/clean-result.py` does not exist — the file lives at `_metric1/clean-result.py`. The subprocess fails silently because `capture_output=True` swallows stderr and the return code is never checked. Logged as `BUG-CODE-003`.

---

## Frontend JS/JSX files (from Task 6)

`Frontend/src/` contains 29 `.js`/`.jsx` files plus 7 `.css` files and 2 image assets. The import graph rooted at `index.js` reaches 26 of the 29 JS files; 3 are orphaned. There is also one orphaned CSS file (a duplicate at the wrong directory level) and one orphaned PNG.

### Reachable files (transitive closure of `index.js → App.js → …`)

**Pages:** `App.js`, `index.js`, `pages/Start.js`, `pages/Plan.js`, `pages/Metric1.js`, `pages/Metric2.js`, `pages/LeftPanel.js`, `pages/Logs.js`.

**Plan flow:** `pages/PlanComponents/{GoalDropdown,GeneratePlan,TopKControls,PlanViewer,RightPanel}.js`.

**Metric1 flow:** `pages/Metric1_Components/{Heuristics,Options,Results,DisplayGoal,RightPanel}.js`.

**Metric2 flow:** `pages/Metric2_Components/{Heuristics,Options,Results,InitialGoalSelection,RightPanel}.js`.

**Visualization:** `components/AttackGraph.jsx`, `components/AttackGraphM1.jsx`, `components/AttackGraphM2.jsx` (entered via `Plan.js:9`, `Metric1.js:7`, `Metric2.js:7`).

**Live CSS:** `styles.css`, `pages/css/{LeftPanel,Metric1,Plan,start,rightPanel}.css`.

**Live images:** `images/i-exam.png` (referenced by `LeftPanel.js:3`).

### Unreachable files

| File | Evidence |
|---|---|
| `Frontend/src/pages/rightPanel-bkp.js` | `-bkp` suffix declares intent. `grep -rn "rightPanel-bkp" Frontend/` returns zero callers. The endpoint it calls (`/api/log`) is also called from the live `Logs.js:14`. |
| `Frontend/src/components/YourParentComponent.jsx` | Imports `./AttackGraph` and calls `/api/save-goal` + `/api/build-optimal-plan`, but the live equivalents live in `PlanComponents/GoalDropdown.js`, `PlanComponents/GeneratePlan.js`, and `Plan.js` itself. `grep -rn "YourParentComponent" Frontend/` returns only the file's own definition. |
| `Frontend/src/components/YourParentComponentM2.jsx` | Mirror of the above for Metric2 (imports `./AttackGraphM2`, calls `/api/save-goal-m2` + `/api/m2-analysis`). Same `grep` result — no importers. |
| `Frontend/src/css/rightPanel.css` | Located at `Frontend/src/css/`. Every `import` of `rightPanel.css` resolves to `Frontend/src/pages/css/rightPanel.css` instead (e.g. `pages/Metric1_Components/RightPanel.js:1: import "./../css/rightPanel.css";` → `pages/css/rightPanel.css`). The `Frontend/src/css/` copy has no caller. |
| `Frontend/src/images/Screenshot 2025-10-11 at 5.37.25 PM.png` | Not imported anywhere. Spaces in the filename and the timestamp pattern suggest a debugging dump that was never deleted. |

### Inline duplication noted (no file-level dead, but Phase 1 candidates)

- `TopKPlanViewer` is defined inline in two files: `Frontend/src/pages/Plan.js:225` and `Frontend/src/pages/PlanComponents/RightPanel.js:30`. Both are reachable; the duplication is at the function level. Recommend extracting to `PlanComponents/TopKPlanViewer.js`.

---

## Dependencies (from Task 7)

### `requirements.txt` (8 entries — none unpinned to a version)

| Package | Used? | Evidence |
|---|---|---|
| `fastapi` | ✅ | `Server/main.py:1` |
| `uvicorn[standard]` | ✅ | runtime: `start.sh:38`, `Dockerfile:60`. No `import uvicorn` (correct — invoked as `python -m uvicorn`). |
| `openai` | ✅ | `Backend/pages/handler/build_api.py` (via `from openai import OpenAI`) |
| `forbiditerative` | ✅ | `_build_plan/build_topk_plan.py` adds `Backend/forbiditerative/` to `sys.path` and imports submodules. The pip package and the in-repo `Backend/forbiditerative/` directory provide overlapping content; verify in Phase 1 which one actually loads at runtime. |
| `watchfiles` | ✅ | `Server/main.py:29` (`from watchfiles import awatch`, optional — falls back if missing) |
| `aiofiles` | ✅ | `Server/main.py:8` |
| `python-multipart` | ✅ | required transitively by FastAPI for `UploadFile` (`Server/main.py:1`). Correct to declare explicitly. |
| `pandas` | ✅ | `Metric1/{no,with}_heuristic/src/Metric1_Network_*.py` and `Metric2/...` |

**No declared deps are dead** — every entry has a real consumer.

**Issues with `requirements.txt` itself:**
- **No version pins.** Every line is a bare package name; rebuilds are non-deterministic. Phase 1 should pin to specific versions and add a hash-locked `requirements.lock` (or migrate to `uv` / `poetry`).
- **No separation of runtime vs. dev/test deps.** Once tests are added, they will need to land in a separate file (`requirements-dev.txt`).

### `Frontend/package.json` (9 dependencies)

| Package | Used? | Evidence |
|---|---|---|
| `react` | ✅ | `index.js`, every component |
| `react-dom` | ✅ | `index.js` (`react-dom/client`) |
| `react-router-dom` | ✅ | `App.js` |
| `react-scripts` | ✅ | build tooling (`npm run build` → CRA) |
| `cytoscape` | ✅ | `components/AttackGraph*.jsx` |
| `cytoscape-elk` | ✅ | `components/AttackGraph*.jsx` |
| `react-cytoscapejs` | ✅ | `components/AttackGraph*.jsx` |
| `elkjs` | ✅ (transitive only) | Required as a peer of `cytoscape-elk`; never imported directly. Keep — it's the correct way to declare a peer-needed lib. |
| `react-draggable` | ❌ **DEAD** | `grep -rn "react-draggable\|Draggable" Frontend/src/` → zero matches. Installed twice in `install-dependencies.sh:11`. Drop in Phase 1. |

**Issues with `package.json` itself:**
- **No `devDependencies` section.** ESLint and any future test runners will need one.
- **`react-router-dom` is at `^7.9.2`** — v7 has breaking changes from v6 (the `<Routes>` API and data routers shipped differently). Confirmed working with the current `App.js` but worth noting for future upgrades.

---

## Config / misc files (from Task 7)

### `dockerignore` — missing leading dot (Docker is **not** reading this file)

- File is named `dockerignore`, not `.dockerignore`. Docker only reads `.dockerignore`, so the build context currently includes `.git/`, `.iEXAM/`, `node_modules/`, `Logs/`, the `.env` file (with the live key), and everything else this file claims to exclude. Build is slower and `.env` may be baked into image layers.
- **Phase 1 fix:** rename `dockerignore` → `.dockerignore`. Verify `.env` is not in any layer with `docker history`.
- **Severity:** P1 — actively leaks secrets into image layers if anyone has built the container locally.

### `reset_metrics.sh` — entire script is commented out

- All 28 lines are `#`-prefixed (lines 1-28); only blank lines remain executable. Calling this script is a no-op.
- Referenced from the older Dockerfile (`Dockerfile:24-25`, currently commented out) but never invoked from `Server/main.py`, `start.sh`, or any live path.
- **Phase 1 fix:** delete the file outright, or restore the body if the cleanup is needed.

### `pathcheck.py` — broken developer tool with hardcoded foreign path

- `pathcheck.py:25` calls `find_absolute_paths('/Users/rakeshpodder/Documents/GitHub/i-Exam-SACMAT/i-Exam-webApp')` — a path that does not exist in this checkout (it points at a different, older project location).
- Not imported, not invoked from any orchestrator or script.
- **Phase 1 fix:** delete, or repoint to `os.path.dirname(__file__)` and add to a `tools/` directory if the diagnostic is still useful.

### `start.sh` — bare command on line 18 + missing `-f` on `rm`

- Line 18 reads `Clear the graphData directory in _build_plan` with no `#` prefix. Bash tries to execute `Clear` as a command on every run; produces `start.sh: line 18: Clear: command not found` then continues (no `set -e`, so it's non-fatal but ugly).
- Line 12 (`rm log.txt`) and line 16 (`rm Backend/pages/data/goal.txt`) lack `-f`, so the first run after a fresh clone (or after any successful run that deletes them) prints `rm: ... No such file or directory`.
- No shebang line — relies on the user's login shell. If invoked as `sh start.sh` on a system where `/bin/sh` is dash or ash, the `lsof` command may behave differently.
- **Phase 1 fix:** add `#!/usr/bin/env bash` and `set -uo pipefail`, prefix line 18 with `#`, change `rm` to `rm -f`.

### `install-dependencies.sh` — installs deps in the wrong directory

- Lines 9-11 run `npm install` and `npm i …` from the repo root, but `package.json` lives in `Frontend/`. On a fresh checkout this fails with `npm error ENOENT … package.json`.
- Lines 10-11 are duplicates: same `cytoscape react-cytoscapejs cytoscape-elk elkjs` install repeated twice.
- Line 11 also installs `react-draggable`, which is dead (see `package.json` table above).
- **Phase 1 fix:** wrap the npm calls in `( cd Frontend && npm ci )`, drop the duplicate, drop `react-draggable`.

### `Dockerfile` — non-deterministic Node, `npm install` instead of `npm ci`, missing pinned versions

- Lines 33-35 `apt-get install -y nodejs npm` from Debian Bookworm's default repos. The pinned Node version drifts with the base image, which contradicts the Python 3.11 pin.
- Line 39: `RUN cd Frontend && npm install`. With a `package-lock.json` present, this should be `npm ci` for reproducible builds (and would fail loudly on lockfile drift instead of silently resolving).
- The container does not declare `NVIDIA_API_KEY` as expected by the application; relies on `docker-compose.yml` `env_file` (which itself points at the wrong filename — see below).
- The first 27 lines are a commented-out earlier multi-stage variant. Either restore (and use multi-stage to shrink the final image), or delete the dead block.
- **Phase 1 fix:** use `node:20-bookworm` as a build stage, copy the `Frontend/build/` artifact into a slim Python runtime, switch to `npm ci`, drop the dead comment block.

### `docker-compose.yml` — `env_file: .venv` is wrong

- Line 12 declares `env_file: - .venv`. `.venv` is by convention the Python virtualenv directory (and `.iEXAM/` is what this project actually uses). The convention for env files is `.env`. As-is, compose either fails with `cannot find /app/.venv` or silently loads nothing.
- **Phase 1 fix:** change to `.env`. Add a comment that the file must contain `NVIDIA_API_KEY=…`.

### `Logs/uvicorn.stdout.log` — accidentally checked-in artifact (currently untracked)

- Untracked but present (visible in `git status`). Not in `.gitignore` either. Let it through `git add` once and it's in the history.
- **Phase 1 fix:** add `Logs/*.log` and `Logs/log.txt` to `.gitignore` (the directory itself should stay, with a `.gitkeep`).

---

## Summary roll-up (Task 7 close-out)

| Category | Count | Where |
|---|---|---|
| Duplicate-name route handlers | 6 groups (covering 13 of 37 routes) | Backend routes table |
| Dead routes | 1 (`/api/metric2-graph-data/{filename}`) | Backend routes table |
| Dead Python files | 3 | Backend Python table |
| Suspected-dead Python files | 4 (`test.py` × 4) | Backend Python table |
| Dead JS/JSX files | 3 | Frontend JS/JSX table |
| Dead CSS files | 1 (`src/css/rightPanel.css` — duplicate at wrong path) | Frontend JS/JSX table |
| Dead image assets | 1 (`Screenshot 2025-10-11 …`) | Frontend JS/JSX table |
| Unused npm deps | 1 (`react-draggable`) | Dependencies table |
| Unused pip deps | 0 | Dependencies table |
| Stale / broken scripts | 4 (`reset_metrics.sh`, `pathcheck.py`, `start.sh`, `install-dependencies.sh`) | Config / misc table |
| Mis-named config files | 1 (`dockerignore` → `.dockerignore`) | Config / misc table |
| Hardcoded base URLs in frontend | 2 (`GoalDropdown.js:3`, `InitialGoalSelection.js:3`) | Backend routes table |
