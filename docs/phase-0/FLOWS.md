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

- **Purpose:** _
- **Entry point URL:** `/plan`
- **Prerequisites:** _
- **User steps:** _
- **API call sequence:**

  | # | Method | Endpoint | Request body | Response | Latency |
  |---|---|---|---|---|---|

- **Inputs produced:** _
- **Outputs produced:** _
- **Pain points observed:** _
- **Screenshots:** `screenshots/flow2-*.png`

---

## Flow 3 — Metric1 (with / without heuristic)

- **Purpose:** _
- **Entry point URL:** `/metric1`
- **Prerequisites:** _
- **User steps:** _
- **API call sequence:**

  | # | Method | Endpoint | Request body | Response | Latency |
  |---|---|---|---|---|---|

- **Inputs produced:** _
- **Outputs produced:** _
- **Pain points observed:** _
- **Screenshots:** `screenshots/flow3-*.png`

---

## Flow 4 — Metric2 (with / without heuristic)

- **Purpose:** _
- **Entry point URL:** `/metric2`
- **Prerequisites:** _
- **User steps:** _
- **API call sequence:**

  | # | Method | Endpoint | Request body | Response | Latency |
  |---|---|---|---|---|---|

- **Inputs produced:** _
- **Outputs produced:** _
- **Pain points observed:** _
- **Screenshots:** `screenshots/flow4-*.png`
