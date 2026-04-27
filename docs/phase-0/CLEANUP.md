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
