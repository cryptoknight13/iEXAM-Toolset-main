# FLOWS.md — i-EXAM Phase 0 User Flows

Each flow is a section below. Sections are filled in during Tasks 8-11.

---

## Flow 1 — Start (Upload + PDDL Generation)

- **Purpose:** Bootstrap an analysis. The user uploads a 4-file network description (nodes, edges, CVE catalog, CVE-to-node mapping), the server converts it to a PDDL domain + problem pair, and the user picks an attacker goal node. Everything downstream (Plan, Metric1, Metric2) reads the artifacts produced here.
- **Entry point URL:** `/`
- **Prerequisites:** None — fresh analysis. (`Backend/pages/data/` and `Backend/pddl/` may contain stale artifacts from a prior run; the upload + generate steps overwrite them.)
- **User steps:**
  1. Open `/` (renders `Frontend/src/pages/Start.js`).
  2. Use the four file pickers to attach `node-data.json`, `connectivity-edge.json`, `cve-data.json`, `cve-in-node.json`.
  3. Click "Upload" → calls `POST /api/upload`. On success the page enables the "Generate PDDL" button.
  4. Click "Generate PDDL" → calls `POST /api/generate-pddl`. On success the "Download Domain"/"Download Problem" links and the goal-picker activate.
  5. (Optional) Click "Download Domain" / "Download Problem" to save the PDDL files locally.
  6. The goal dropdown (`PlanComponents/GoalDropdown.js`) calls `GET /api/goals`, displays the list, the user picks one, and a save button fires `POST /api/save-goal`.
- **API call sequence (measured 2026-04-28, single request, server warm):**

  | # | Method | Endpoint | Request body | Response | Latency (server) |
  |---|---|---|---|---|---|
  | 1 | POST | `/api/upload` | `multipart/form-data` × 4 JSON files | `200 {"success":true,"files":[…4 entries with absolute server paths…]}` | 95 ms |
  | 2 | POST | `/api/generate-pddl` | (empty) | `200 {"success":true}` | 72 ms |
  | 3 | GET | `/api/download/netdomain` | — | `200 application/octet-stream` (31,644 bytes) | 11 ms |
  | 4 | GET | `/api/download/netproblem` | — | `200 application/octet-stream` (9,681 bytes) | 2 ms |
  | 5 | GET | `/api/goals` | — | `200 ["Web Server A", … 14 names …]` | 3 ms |
  | 6 | POST | `/api/save-goal` | `{"goal":"Web Server A"}` | `200 {"status":"ok"}` | 46 ms |

  Raw trace: `docs/phase-0/api-traces/flow1.txt`.

- **Inputs produced (on disk after the flow):**
  - `Backend/pages/data/{node-data.json, connectivity-edge.json, cve-data.json, cve-in-node.json}`
  - `Backend/pages/data/goal.txt` (single line — selected goal node's display name)
  - `Backend/pages/_build_plan/graphData/{node-data.json, connectivity-edge.json, cve-data.json, cve-in-node.json}` (mirror copy made by `/api/upload` for the visualization layer)
- **Outputs produced:**
  - `Backend/pddl/NetDomain.pddl` (~32 KB) — full PDDL domain with operators per CVE
  - `Backend/pddl/NetProblem.pddl` (~10 KB) — initial state + goal placeholder (real goal is wired in by Flow 2's `modify_goal.py`)
- **Pain points observed (Track A — programmatic):**
  - **`/api/upload` validation is shallow.** Each field is checked for a `.json` suffix only; the contents are not parsed. Uploading `"hello"` as `node-data.json` would save successfully and break `/api/generate-pddl` later. Mismatched field-to-file pairings (e.g. uploading `node-data.json` as the `cve_data_file` field) are also silently accepted. **Fix in v2:** validate JSON parseability and required keys at upload time.
  - **`/api/upload` response leaks absolute server paths** in the `files[].path` field (`/Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset/...`). Drop the field — the frontend doesn't use it.
  - **`/api/generate-pddl` leaks Python tracebacks.** With the data dir empty, the route returns `HTTPException(500, detail=e.stderr)` containing a full `FileNotFoundError` traceback with the project's absolute path on the server. **New Bug: `BUG-API-001` (P2 — info disclosure + poor UX)** logged below.
  - **Inconsistent success envelopes.** `/api/upload` returns `{"success":true,"files":[…]}`, `/api/generate-pddl` returns `{"success":true}`, `/api/save-goal` returns `{"status":"ok"}`. Three different shapes for "it worked." Standardize in v2.
  - **`/api/generate-pddl` swallows stdout.** `subprocess.run(..., capture_output=True, check=True)` discards `result.stdout` — the PDDL generation script's `print()` calls only land in the captured-but-unused buffer. If the script logs warnings (e.g. about CVEs without a known node), the user never sees them. (See `Backend/pages/_start_i_Exam/generate_pddl_from_json.py`.)
  - **No partial-success handling.** If 3 of the 4 uploads succeed and the 4th raises, the route returns a 500 but the first 3 files are already on disk in their final destination — the user is left with mixed-version data.
  - **`POST /api/save-goal` accepts any string.** It does not validate the value against the list returned by `/api/goals`. Typos or stale data flow through to Plan/Metric flows where they later cause planner failures.
- **Pain points observed (Track B — UI):** _filled in during Task 14_
- **Screenshots:** `screenshots/flow1-*.png` (Track B — Task 14)
- **Track A artifacts:** `docs/phase-0/api-traces/flow1.txt`

---

## Flow 2 — Plan (Optimal + Top-K)

- **Purpose:** Generate two artifacts: (a) the **optimal** attack plan from any attacker entry point to the user-selected goal, computed by Fast Downward; (b) the **top-K** plans from the same network/goal, computed by ForbidIterative. Each plan is then handed to the NVIDIA Nemotron-Super-49b LLM for a natural-language explanation.
- **Entry point URL:** `/plan`
- **Prerequisites:** Flow 1 must have completed: `Backend/pages/data/{node-data, connectivity-edge, cve-data, cve-in-node}.json` and `Backend/pages/data/goal.txt` must exist; `Backend/pddl/{NetDomain,NetProblem}.pddl` must exist.
- **User steps:**
  1. Open `/plan` (renders `Frontend/src/pages/Plan.js`).
  2. Click "Generate Optimal Plan" → calls `POST /api/build-optimal-plan`. The button stays disabled while the call is in flight (~30-90 s including LLM round-trip).
  3. Page automatically calls `GET /api/optimal-plan` and `GET /api/plan-explanation` to populate the plan view and the explanation text.
  4. (Optional) Pick a *K* in the top-K controls and click "Generate Top-K". The frontend calls `POST /api/topk/config` (saves K) then `POST /api/build-topk-plan`. Wall time scales with *K* (~1-2 minutes for K=2 here).
  5. Page calls `GET /api/topk-plans` (LLM explanations) and `GET /api/topk-plans-pddl` (raw planner output).
  6. Visualization layer (`AttackGraph.jsx`) calls `GET /api/graph-data/connectivity-edge.json` for the topology and `GET /api/plan-graph-data/connectivity-edge.json` for the plan-edge overlay.
- **API call sequence (measured 2026-04-28, server warm, K=2):**

  | # | Method | Endpoint | Request body | Response | Latency |
  |---|---|---|---|---|---|
  | 1 | POST | `/api/build-optimal-plan` | (empty) | `200 {"success":true}` | **37 s** (1st run) / **84 s** (re-run) — Fast Downward plus LLM call |
  | 2 | GET | `/api/optimal-plan` | — | `200` plain text plan (327 bytes) | 13 ms |
  | 3 | GET | `/api/plan-explanation` | — | `200` plain text — **content is the LLM prompt template, not an explanation** | 1 ms |
  | 4 | POST | `/api/topk/config` | `{"k":2}` | `200 {"success":true,"k":2}` | 5 ms |
  | 5 | POST | `/api/build-topk-plan` | (empty) | `200 {"success":true}` | **118 s** — ForbidIterative + 2× LLM call |
  | 6 | GET | `/api/topk-plans` | — | `200 {"success":true,"plans":[null,null]}` — **both explanations are null** | 18 ms |
  | 7 | GET | `/api/topk-plans-pddl` | — | `200 application/json` (1,246 bytes) — raw planner output is correct | 2 ms |
  | 8 | GET | `/api/graph-data/connectivity-edge.json` | — | `200 application/json` (623 bytes) — full topology | 6 ms |
  | 9 | GET | `/api/plan-graph-data/connectivity-edge.json` | — | `200 {"ce0":["n0","n1"]}` (19 bytes — one edge) | 1 ms |
  | 10 (neg.) | GET | `/api/plan-graph-data/MISSING.json` | — | `404 {"detail":"MISSING.json not found in plan graphData"}` | 1 ms |

  Raw trace: `docs/phase-0/api-traces/flow2.txt`.

- **Inputs produced (on disk):**
  - `Backend/pages/_build_plan/results/optimal_plan.txt` — Fast Downward output
  - `Backend/pages/_build_plan/results/optimal_plan.json` — same plan + cost as JSON
  - `Backend/pages/_build_plan/results/explanation_for_plan.txt` — **broken: contains the input prompt template, not the LLM explanation. See `BUG-LLM-001`.**
  - `Backend/pages/_build_plan/results/topk_plans.json` — ForbidIterative top-K plans + costs
  - `Backend/pages/_build_plan/results/Top_k_plan_explanations.json` — **broken: every `explanation` field is `null`. Same root cause as `BUG-LLM-001`.**
  - `Backend/pages/_build_plan/results/topk_k.txt` — last-saved K
  - `Backend/pages/_build_plan/graphData/{connectivity-edge,...}.json` — visualization sources (mirror of upload)
- **Outputs produced (visible to the user):**
  - The plan text (works).
  - The English explanation (**does not work** — the user sees the prompt template).
  - Top-K plans (raw planner output works; explanations are null).
  - Attack-graph overlay (works for the topology layer; the plan layer renders only the first edge of the optimal plan because `/api/plan-graph-data/...` returns only one edge — confirm in Phase 1 whether that's intentional or another bug).
- **Pain points observed (Track A — programmatic):**
  - **`BUG-LLM-001` (P1, new, logged in `BUGS.md`).** The streaming OpenAI/NVIDIA SDK occasionally yields chunks with empty `choices` (e.g. the final usage-only chunk). `Backend/pages/handler/build_api.py:45` does `chunk.choices[0].delta.content` without guarding. The `IndexError` is caught by the broad `except Exception`, the function returns `None`, and `build_explanation_for_plan.py:38` treats that as a fallthrough — leaving the prompt template on disk. **Repro is deterministic** with the live key on 2026-04-28. This breaks the product's main value-add (English plan explanations) on every Plan + Metric flow.
  - **No progress feedback during 30-120 s blocking calls.** `/api/build-optimal-plan` and `/api/build-topk-plan` block the request until all subprocesses (Fast Downward + LLM + plan-data writer) finish. The UI just spins. v2 should switch to job IDs + SSE / polling — the existing `/api/graph-events` SSE channel is a partial precedent.
  - **Top-K diversity looks degenerate.** With K=2, plan #2 was the same exploit action repeated twice (cost 3) — i.e. ForbidIterative isn't generating meaningfully different plans for this network. Could be a tooling issue, not a server bug; flag for Phase 1 review.
  - **`/api/plan-graph-data/{filename}` returns only one edge.** With a 2-action plan that traverses one edge (attacker → web-server-a), the response is a single `{"ce0":["n0","n1"]}`. If a longer plan would correctly return its full edge set is unverified — re-test in Flow 3/4 where plans are longer.
  - **`/api/topk-plans` swallows JSON parse errors.** `Server/main.py:351` catches every `Exception` and returns an empty list. A malformed `Top_k_plan_explanations.json` would silently degrade to "no plans" instead of surfacing the parse error.
  - **`/api/build-topk-plan` mixes error-handling styles.** It calls subprocess with `check=False` and reads `res.returncode`, then raises `HTTPException` from inside the same `try` block whose `except` catches `CalledProcessError` only — meaning the explicit `HTTPException` re-raise in `:311` is the only way the user-facing error is surfaced for the first subprocess; the next two subprocesses use `check=True` and fall back to `e.stderr` (re-introducing the BUG-API-001 traceback leak).
- **Pain points observed (Track B — UI):** _filled in during Task 14_
- **Screenshots:** `screenshots/flow2-*.png` (Track B — Task 14)
- **Track A artifacts:** `docs/phase-0/api-traces/flow2.txt`

---

## Flow 3 — Metric1 (with / without heuristic)

- **Purpose:** Compute Metric1 — the smallest set of *defensive changes* (per-node configuration tweaks) that would invalidate the optimal attack plan. The user picks "with" or "without" heuristic, the planner enumerates candidate option sets, the user selects one, and the system re-plans against the modified network and produces an LLM-generated English explanation of which CVE was the choke point.
- **Entry point URL:** `/metric1`
- **Prerequisites:** Flow 1 + Flow 2 must have completed: `Backend/pages/data/goal.txt` and `Backend/pages/_build_plan/results/optimal_plan.{txt,json}` must exist.
- **User steps:**
  1. Open `/metric1` (renders `Frontend/src/pages/Metric1.js`).
  2. Page calls `GET /api/goal-txt` and `GET /api/optimal-plan-json` to display the current goal and plan.
  3. Click "Run Metric1" → calls `POST /api/run-metric1-files` to materialise the metric-specific PDDL inputs (`build_metric1_files.py`).
  4. Pick "with heuristic" or "without heuristic" → `POST /api/save-heuristic-m1` saves the choice (`1` for without, `2` for with).
  5. Click "Generate Options" → `POST /api/m1-analysis` runs the planner enumeration + the deterministic option-normalizer + (separately, in `build_llm_for_options.py`) an LLM call that's discarded by the frontend.
  6. Frontend reads `GET /api/options-m1` and renders the normalized options.
  7. User picks an option → `POST /api/save-option`.
  8. Click "Continue Analysis" → `POST /api/continue-m1-analysis` runs solutions/validate/explain/extract-cves; the explain step is the LLM call.
  9. Frontend calls `GET /api/m1-results` for the explanation and `GET /api/cves` for the highlighted CVE list.
- **API call sequence (measured 2026-04-28, server warm, "without heuristic", option 1):**

  | # | Method | Endpoint | Request body | Response | Latency |
  |---|---|---|---|---|---|
  | 1 | GET | `/api/goal-txt` | — | `200` plain text "Web Server A" | 6 ms |
  | 2 | GET | `/api/optimal-plan-json` | — | `200 {"domain":"/Users/.../NetDomain.pddl","problem":"...","plan":[…],"cost":2}` — **leaks absolute server paths** | 2 ms |
  | 3 | POST | `/api/run-metric1-files` | (empty) | `200 {"success":true}` | 30 ms |
  | 4 | POST | `/api/save-heuristic-m1` | `{"choice":"without"}` | `200 {"saved":true}` | 2 ms |
  | 5 | POST | `/api/m1-analysis` | (empty) | `200 {"success":true,"stdout":"<full Fast Downward log including absolute /Users/... paths>"}` (9,774 bytes) | **12 s** — Fast Downward enumerates options |
  | 6 | GET | `/api/options-m1` | — | `200 {"options":["Option 1: Make a change in http dot system", "Option 2: …"], "raw_options":[…]}` | 2 ms |
  | 7 | POST | `/api/save-option` | `{"raw_option":"{'has-initial-state-has-n1-function-1-dot-1 http-dot-system'}"}` | `200 {"saved":true}` | 6 ms |
  | 8 | POST | `/api/continue-m1-analysis` | (empty) | `200 {"success":true}` | **40 s** — solutions + validate + LLM explain + CVE extract |
  | 9 | GET | `/api/m1-results` | — | `200 "No explanation generated."` (25 bytes) — **broken: same `BUG-LLM-001` root cause** | 5 ms |
  | 10 | GET | `/api/cves` | — | `200 {"cves":[]}` — **empty because the explanation file the regex parses is the fallback string, not a real LLM output** | 2 ms |

  Raw trace: `docs/phase-0/api-traces/flow3.txt`.

- **Inputs produced (on disk):**
  - `Backend/pages/_metric1/data/heuristic_option.txt` — `1` (without) or `2` (with)
  - `Backend/pages/_metric1/data/pddl_options.txt` — raw planner option sets
  - `Backend/pages/_metric1/data/pddl_options_normalized.txt` — deterministic English version (NOT LLM-generated; produced by `pddl_option_m1.py`)
  - `Backend/pages/_metric1/data/llm_generated_options.txt` — LLM-generated English version (would normally be there; **broken by `BUG-LLM-001`** — actual content is `Option N: None\n` per option, but the frontend doesn't read this file so the breakage is invisible)
  - `Backend/pages/_metric1/data/user_selected_option.txt` — the option the user chose
  - `Backend/pages/_metric1/data/cves.txt` — extracted CVE list (empty in this run because the explanation file is the fallback string)
- **Outputs produced (visible to the user):**
  - The deterministic normalized option list (works).
  - The "results" panel shows `No explanation generated.` instead of the expected English description of the chosen option's defensive impact (**broken**).
  - The CVE highlight list is empty (**broken — cascade**).
- **Pain points observed (Track A — programmatic):**
  - **`BUG-LLM-001` cascades into Metric1.** `build_llm_for_explanations.py` calls `process_explanation_file`, hits the `IndexError` on the streaming-end chunk, returns None, and the script falls back to writing `"No explanation generated."` to `all_explanations.txt`. The downstream `extract_cves.py` then finds no `CVE-…` patterns in that 25-byte fallback and writes an empty `cves.txt`. The product's Metric1 deliverable is fully degraded today.
  - **`POST /api/m1-analysis` returns 9.7 KB of subprocess stdout** (full Fast Downward log) including absolute `/Users/rakeshpodder/...` paths and the path of the bundled Python interpreter. **Same info-disclosure pattern as `BUG-API-001`.** Either drop the `stdout` field from the success response (the frontend only checks `success`), or sanitize the paths.
  - **`GET /api/optimal-plan-json` leaks absolute server paths** in the `domain`/`problem` fields (`/Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset/...`). The frontend doesn't render those fields — they should be returned as filenames or omitted entirely.
  - **40 s blocking call** for `/api/continue-m1-analysis`. Same lack of progress feedback as Flow 2's plan-build calls. Job-queue + SSE rework needed in v2.
  - **`POST /api/save-option` returns `{"error":"missing raw_option"}` with HTTP 200** when the body is missing the field. Errors should not be 200. (`Server/main.py:537`)
  - **`POST /api/m1-analysis` returns a structured 500 detail** (`{"message":..., "returncode":..., "stdout":..., "stderr":..., "cmd":[...]}`) when the subprocess fails — this directly leaks the absolute path of the Python interpreter and the script. Same class as `BUG-API-001`.
  - **`POST /api/save-heuristic-m1` accepts any string** and silently does nothing if the value is neither "with" nor "without"; no error returned. (`Server/main.py:476-479`)
  - **`build_metric1_main.py` imports `convert_options_to_natural_language`** and runs it as a side-effect during Step 5, but the frontend ignores the LLM-generated output and uses the deterministic normalizer's output instead. Either delete the unused LLM call (saves time + LLM spend) or wire it through to the UI.
- **Pain points observed (Track B — UI):** _filled in during Task 14_
- **Screenshots:** `screenshots/flow3-*.png` (Track B — Task 14)
- **Track A artifacts:** `docs/phase-0/api-traces/flow3.txt`

---

## Flow 4 — Metric2 (with / without heuristic)

- **Purpose:** Compute Metric2 — a *minimal-cost-increase* defensive change set. Where Metric1 finds the smallest *number* of node-config changes that breaks the optimal attack plan, Metric2 finds changes that force the attacker into a longer / costlier plan (cost goes from `c0` → `c1`, with `c1 ≥ c0 + α`). Output: a CSV of candidate solutions, an LLM English explanation comparing initial-vs-final plan costs, and the new (longer) attacker plan.
- **Entry point URL:** `/metric2`
- **Prerequisites:** Flow 1 + Flow 2 must have completed: `Backend/pages/data/goal.txt`, `Backend/pages/_build_plan/results/optimal_plan.{txt,json}`, and the PDDL files in `Backend/pddl/` must exist.
- **User steps (per `Frontend/src/pages/Metric2.js`):**
  1. Open `/metric2`. Page calls `GET /api/goal-txt` and `GET /api/optimal-plan-json` to display the goal and cost. User confirms "Yes" to proceed.
  2. `InitialGoalSelection` renders an initial-goal-subset picker (which goal node should be the *starting* attack target). User picks one → `POST /api/save-goal-m2`. **The picked goal is then silently overridden — see `BUG-CODE-004` below.**
  3. Heuristic toggle → `POST /api/save-heuristic-m2`.
  4. Click "Start M2 Analysis" → `POST /api/m2-analysis`.
  5. `Options` polls `GET /api/options-m2`, user picks one → `POST /api/save-option-m2`.
  6. Click "Show New Path" → `POST /api/continue-m2-analysis` (handler is misnamed `continue_m1_analysis` — see `BUG-CODE-001`).
  7. Frontend reads `GET /api/m2-results` for the explanation, `GET /api/m2-final-plan` for the new plan, and `GET /api/metric2-plan-graph-data/{filename}` for the graph overlay.
- **API call sequence (measured 2026-04-28, server warm, "without heuristic"):**

  | # | Method | Endpoint | Request body | Response | Latency |
  |---|---|---|---|---|---|
  | 1 | GET | `/api/goal-txt` | — | `200 "Web Server A"` | 14 ms |
  | 2 | GET | `/api/optimal-plan-json` | — | `200 {"domain":"/Users/.../NetDomain.pddl","problem":"...","plan":[…],"cost":2}` — **leaks absolute server paths** (same as Flow 3) | 2 ms |
  | 3 | POST | `/api/save-goal-m2` | `{"goals":["Web Server A"]}` | `200 {"saved":true,"goals":["Web Server A"]}` | 71 ms |
  | 4 | POST | `/api/save-heuristic-m2` | `{"choice":"without"}` | `200 {"saved":true}` | 1 ms |
  | 5 | POST | `/api/m2-analysis` | (empty) | **never returned in 8 min wall time. Steps 6–11 were not reachable.** Underlying `build_metric2_main.py` is still running and produced only `metric2_output/plans/{initial_plan,raw_initial_plan}.txt`; no `pddl_options.txt` (the input the next step needs). On a prior run, the same script was left running for **18+ hours** before being killed. See `BUG-PLANNER-001` and `BUG-API-002`. | timeout |
  | 6 | GET | `/api/options-m2` | — | _not measurable — Step 5 never produced inputs_ |
  | 7 | POST | `/api/save-option-m2` | `{"raw_option":"…"}` | _not measurable_ |
  | 8 | POST | `/api/continue-m2-analysis` | (empty) | _not measurable. Handler is misnamed `continue_m1_analysis` (`BUG-CODE-001`)._ |
  | 9 | GET | `/api/m2-results` | — | _not measurable. Same `BUG-LLM-001` cascade expected: `build_llm_for_explanations.py` calls `process_explanation_file`, hits `IndexError`, returns `None`._ |
  | 10 | GET | `/api/m2-final-plan` | — | _not measurable._ |
  | 11 | GET | `/api/metric2-plan-graph-data/node-data.json` | — | _not measurable._ |

  Raw trace: `docs/phase-0/api-traces/flow4.txt`.

- **Inputs produced (on disk, partial because Step 5 hangs):**
  - `Backend/pages/_metric2/data/goal.txt` — `Web Server A` (saved, but ignored — see `BUG-CODE-004`).
  - `Backend/pages/_metric2/data/goal-pddl.txt` — generated PDDL goal block (saved, also ignored).
  - `Backend/pages/_metric2/data/heuristic_option.txt` — `1` (without).
  - `Backend/pages/_metric2/metric2_output/plans/initial_plan.txt` and `raw_initial_plan.txt` — produced.
  - `Backend/pages/_metric2/data/pddl_options.txt`, `pddl_options_normalized.txt`, `metric2_output/results/results_m2_network_no_heuristic.csv` — **never produced** in Track A runs.
- **Outputs produced (visible to the user):** none from a clean run. The product's Metric2 deliverable does not complete.
- **Pain points observed (Track A — programmatic):**
  - **`/api/m2-analysis` does not complete (`BUG-PLANNER-001`).** `build_metric2_main.py` enters `Metric2_Network_No_Heuristic.run()` → `Problem.MeSearch()` → `astarSearch()`, which calls `Problem.orig_isGoal()` per state (`Problem.py:151`), which calls `get_k_plan_list()` → `plan_topk.sh` → `forbiditerative/plan.py`. ForbidIterative crashes ("Could not interpret the argument of `--search` as a search algorithm" — surfaced in `Logs/log.txt` at `2026-04-28 20:58:05`), `plan_list_for_this_node` is empty, `optimality_flag = False`, A* moves to the next state, and the cycle repeats. Bail condition is `len(self.solutions) == 5` (`Problem.py:179`) — solutions never increment because every ForbidIterative call fails, so the search is effectively unbounded and eats the entire reachable state space.
  - **No subprocess timeout in `/api/m2-analysis` (`BUG-API-002`).** When the curl client gave up at 10 min, the `build_metric2_main.py` Python process kept running. The CPU time accumulated to 23 min over **18 hours** of wall time before manual `pkill -9` — held a server worker the whole time and silently consumed planning compute.
  - **User's selected goal is silently ignored (`BUG-CODE-004`).** `build_metric2_main.py:254` hardcodes `selected_goal = 'admin_for_m2.pddl'` regardless of whatever was just saved by `/api/save-goal-m2`. The whole `save-goal-m2` → `generate_goal_pddl.py` → `build_metric2_domain_problem.py` chain is dead code from the script's perspective.
  - **Handler name collision (`BUG-CODE-001`).** `Server/main.py:752` defines a function called `continue_m1_analysis` that handles `/api/continue-m2-analysis`. Five other handler-name reuses follow the same template (see `CLEANUP.md` "Duplicate handler-name groups").
  - **`build_metric2_main.py` invokes a non-existent `clean-result.py` (`BUG-CODE-003`).** Output is captured and the return code is discarded, so the no-op is invisible.
  - **Same path leaks as Flow 3.** `/api/optimal-plan-json` returns absolute server paths in `domain`/`problem` fields. `/api/m2-analysis`'s success body would return `{"success": true, "stdout": <full subprocess output>}` (line 727) — same info-disclosure pattern as `/api/m1-analysis`. The 500 path on m2-analysis returns a structured detail with `stdout`, `stderr`, and the full `cmd` array including the absolute path of the Python interpreter.
  - **`POST /api/save-option-m2` returns `{"error":"missing raw_option"}` with HTTP 200** when the field is missing (`Server/main.py:739-748`). Same anti-pattern as Flow 3's `/api/save-option`.
  - **`BUG-LLM-001` cascade applies here too.** Once Steps 5–8 are unblocked, `build_llm_for_explanations.py` will hit the same streaming-loop `IndexError` and `all_explanations.txt` will end up either empty or as the prompt template. The `Backend/pages/_metric2/metric2_output/results/explanations/all_explanations.txt` file from a prior successful (pre-bug) run still on disk contains a real LLM-written paragraph, confirming that the wiring is otherwise correct.
  - **`/api/m2-final-plan` falls back to `initial_plan.txt` when `final_plan.txt` is missing.** Useful, but with no signal in the response indicating *which* file was returned, the frontend can show "the new plan" when in reality nothing changed. Should at least return a header or a JSON envelope.
- **Pain points observed (Track B — UI):** _filled in during Task 14_
- **Screenshots:** `screenshots/flow4-*.png` (Track B — Task 14)
- **Track A artifacts:** `docs/phase-0/api-traces/flow4.txt`
