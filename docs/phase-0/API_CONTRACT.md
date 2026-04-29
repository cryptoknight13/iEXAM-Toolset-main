# API_CONTRACT.md — i-EXAM v2 Draft API

**Status:** Draft. Locked at the end of Phase 0. Phase 1 (backend) and Phase 3 (frontend) both build against this.

**Base URL:** `/api/v2`

The legacy `/api/...` routes (no `v2` prefix) continue to exist during Phase 1 as a thin compatibility shim that calls into the new handlers; they are removed at the start of Phase 4.

## Design principles

1. **Schema-validated input.** Every endpoint that accepts a body declares a Pydantic model. No `body.get(...)` access in handlers. Bad input is rejected with `422 VALIDATION_FAILED` and a per-field error map. Closes BUG-API-003 and BUG-API-004.
2. **HTTP status reflects outcome.** 2xx = success, 4xx = client error, 5xx = server error. There is no `200 OK + {"error": ...}` anti-pattern.
3. **No traceback leakage.** 5xx bodies contain only `code` + `message` + a server-side `request_id`. Full stack traces go to `Logs/log.txt` only. Closes BUG-API-001 (and the new BUG-API-003 cascade).
4. **Subprocess timeouts are mandatory.** Every long-running endpoint passes a `timeout=` to the planner subprocess and returns `504 PLANNER_TIMEOUT` on hit. Closes BUG-API-002 / BUG-PLANNER-001 cascade.
5. **No "step N of N" filesystem state passed between endpoints.** Each request takes an `analysis_id` and the server resolves the working directory; this removes the implicit ordering between e.g. `save-option` and `continue-m1-analysis` and lets the frontend retry safely.
6. **Single goal-input schema.** Plan and Metric2 both POST `{ "goal": "..." }` (singular). The plural `{ "goals": [...] }` shape from `save-goal-m2` is dropped — the UI was always sending a single value anyway. Closes the schema asymmetry surfaced in Flow 2 R2.
7. **No streaming-LLM crashes on empty `choices`.** The streaming wrapper guards `chunk.choices[0]` and treats empty deltas as no-op. Closes BUG-LLM-001.

## Error envelope

Applies to every non-2xx response:

```json
{
  "error": {
    "code": "MISSING_GOAL",
    "message": "Field 'goal' is required.",
    "details": { "field": "goal" },
    "request_id": "01J…"
  }
}
```

Stable error codes (initial set; expand as endpoints land):

| Code | HTTP | When |
|---|---|---|
| `VALIDATION_FAILED` | 422 | Body fails Pydantic validation. `details` is the field-error map. |
| `NOT_FOUND` | 404 | Named resource (analysis, plan, goal) missing. |
| `INVALID_STATE` | 409 | Caller invoked endpoint out of order (e.g. `continue-m1-analysis` before `save-option`). |
| `PLANNER_FAILED` | 502 | Fast Downward / ForbidIterative exited non-zero. |
| `PLANNER_TIMEOUT` | 504 | Subprocess exceeded timeout. |
| `LLM_FAILED` | 502 | NVIDIA Integrate call errored or returned no content. |
| `INTERNAL_ERROR` | 500 | Last-resort catch-all. Never leaks tracebacks. |

## Success envelope

Endpoints return their payload directly. **No** `{"success": true, ...}` wrapper. The HTTP status is the success signal.

---

## Endpoints

### Group 1 — Upload & PDDL generation (Flow 1)

#### `POST /api/v2/analyses` — start a new analysis

Replaces legacy `POST /api/upload` + `POST /api/generate-pddl` (atomic).

- **Purpose:** Accept the 4 network JSON files and immediately generate the PDDL domain + problem. Removes the two-step race in v1.
- **Request:** `multipart/form-data`
  - `node_data` (`application/json`)
  - `connectivity_data` (`application/json`)
  - `cve_data` (`application/json`)
  - `node_cve_data` (`application/json`)
- **Response 201:**
  ```json
  {
    "analysis_id": "01J…",
    "uploaded": [{ "name": "node-data.json", "bytes": 1234 }],
    "pddl": {
      "domain_path": "pddl/NetDomain.pddl",
      "problem_path": "pddl/NetProblem.pddl"
    }
  }
  ```
- **Response 422:** `VALIDATION_FAILED` if any file is not valid JSON or is missing required top-level keys.
- **Legacy:** `POST /api/upload` (`Server/main.py:89`) and `POST /api/generate-pddl` (`Server/main.py:135`).

#### `GET /api/v2/analyses/{analysis_id}/pddl/domain`

Returns the generated `NetDomain.pddl` as `text/plain; charset=utf-8`.
- **Legacy:** `GET /api/download/netdomain` (`Server/main.py:151`).

#### `GET /api/v2/analyses/{analysis_id}/pddl/problem`

Returns the generated `NetProblem.pddl` as `text/plain; charset=utf-8`.
- **Legacy:** `GET /api/download/netproblem` (`Server/main.py:162`).

#### `GET /api/v2/analyses/{analysis_id}/goals`

- **Response 200:** `{ "goals": ["Web Server A", "Admin Server", ...] }`
- **Legacy:** `GET /api/goals` (`Server/main.py:172`).

---

### Group 2 — Plan (Flow 2)

#### `PUT /api/v2/analyses/{analysis_id}/goal`

- **Purpose:** Persist the user's selected goal and regenerate `newNetProblem.pddl`. Idempotent — replaces (not appends to) the saved goal.
- **Request body:** `{ "goal": "Web Server A" }`
- **Response 200:** `{ "goal": "Web Server A" }`
- **Response 422:** `VALIDATION_FAILED` if goal is missing/empty or not in the allowed list returned by `GET /goals`.
- **Legacy:** `POST /api/save-goal` (`Server/main.py:194`). Closes BUG-API-003.

#### `POST /api/v2/analyses/{analysis_id}/optimal-plan`

- **Purpose:** Build the optimal attack plan with Fast Downward.
- **Request body:** `{}` (reserved for future planner options).
- **Response 200:**
  ```json
  {
    "plan": ["(attacker-has-access-to-... )", "(... )"],
    "cost": 2,
    "explanation_pending": true
  }
  ```
- **Response 502:** `PLANNER_FAILED` if Fast Downward exits non-zero.
- **Response 504:** `PLANNER_TIMEOUT` if subprocess exceeds 5 minutes.
- **Legacy:** `POST /api/build-optimal-plan` + `GET /api/optimal-plan{,-json}` (`Server/main.py:215, 244, 444`). Three legacy endpoints fold into one.

#### `GET /api/v2/analyses/{analysis_id}/optimal-plan/explanation`

- **Purpose:** LLM-generated natural-language explanation of the optimal plan. Streams when `Accept: text/event-stream`, returns full text otherwise.
- **Response 200:** `text/plain` body or SSE event stream.
- **Response 502:** `LLM_FAILED`.
- **Legacy:** `GET /api/plan-explanation` (`Server/main.py:256`).

#### `POST /api/v2/analyses/{analysis_id}/topk-plan`

- **Purpose:** Build top-K attack plans with ForbidIterative.
- **Request body:** `{ "k": 2 }`  (1 ≤ k ≤ 20)
- **Response 200:**
  ```json
  {
    "k": 2,
    "plans": [
      { "plan": ["(...)", "(...)"], "cost": 2, "explanation": "..." },
      { "plan": ["(...)"], "cost": 1, "explanation": "..." }
    ]
  }
  ```
- **Response 502 / 504:** `PLANNER_FAILED` / `PLANNER_TIMEOUT`. Subprocess timeout is 10 minutes.
- **Legacy:** `POST /api/topk/config` + `POST /api/build-topk-plan` + `GET /api/topk-plans{,-pddl}` (`Server/main.py:270, 284, 334, 357`). Four legacy endpoints fold into one.

---

### Group 3 — Metric 1 (Flow 3)

#### `POST /api/v2/analyses/{analysis_id}/metric1`

- **Purpose:** Run the Metric1 LLM-options pipeline. Single endpoint replaces the v1 chain `run-metric1-files` → `save-heuristic-m1` → `m1-analysis`.
- **Request body:** `{ "use_heuristic": false }`
- **Response 200:**
  ```json
  {
    "options": [
      { "id": 1, "label": "Make a change in http dot system",      "raw": "{'has-initial-state-…'}" },
      { "id": 2, "label": "Make a change in windows 7 spi …",       "raw": "{'has-initial-state-…'}" }
    ],
    "stdout_excerpt": "first 2 KB of planner stdout for debugging"
  }
  ```
- **Response 502 / 504:** `PLANNER_FAILED` / `PLANNER_TIMEOUT` / `LLM_FAILED`.
- **Legacy:** `POST /api/run-metric1-files` + `POST /api/save-heuristic-m1` + `POST /api/m1-analysis` + `GET /api/options-m1` (`Server/main.py:455, 470, 486, 522`).

#### `POST /api/v2/analyses/{analysis_id}/metric1/explanation`

- **Purpose:** Pick an option (by index) and run the explanation LLM call. Index, not raw string — closes BUG-API-004.
- **Request body:** `{ "option_id": 1 }`
- **Response 200:**
  ```json
  {
    "option_id": 1,
    "explanation": "Adding the change in http dot system…",
    "cves": ["CVE-2015-1635"]
  }
  ```
- **Response 422:** `VALIDATION_FAILED` if `option_id` is not in the list returned by the previous step.
- **Response 502:** `LLM_FAILED` (also raised when the LLM completes but returns empty text — closes BUG-LLM-001's silent-empty case).
- **Legacy:** `POST /api/save-option` + `POST /api/continue-m1-analysis` + `GET /api/m1-results` + `GET /api/cves` (`Server/main.py:531, 543, 586, 598`).

---

### Group 4 — Metric 2 (Flow 4)

#### `POST /api/v2/analyses/{analysis_id}/metric2`

- **Purpose:** Run the Metric2 path-exploration analysis. Single endpoint replaces the v1 chain `save-goal-m2` → `save-heuristic-m2` → `m2-analysis`. **Goal selection actually drives the planner** — closes BUG-CODE-004.
- **Request body:** `{ "goal": "Web Server A", "use_heuristic": false }`
- **Response 200:**
  ```json
  {
    "options": [
      { "id": 1, "label": "Make a change in …", "raw": "{'…'}" }
    ]
  }
  ```
- **Response 502 / 504:** `PLANNER_FAILED` / `PLANNER_TIMEOUT` / `LLM_FAILED`. Subprocess timeout is 30 minutes (Metric2 is the longest pipeline).
- **Legacy:** `POST /api/save-goal-m2` + `POST /api/save-heuristic-m2` + `POST /api/m2-analysis` + `GET /api/options-m2` (`Server/main.py:611, 657, 671, 730`).

#### `POST /api/v2/analyses/{analysis_id}/metric2/explanation`

- **Purpose:** Pick an option and run the explanation + final-plan generation.
- **Request body:** `{ "option_id": 1 }`
- **Response 200:**
  ```json
  {
    "option_id": 1,
    "explanation": "…",
    "final_plan": ["(...)", "(...)"]
  }
  ```
- **Response 422 / 502:** as Group 3.
- **Legacy:** `POST /api/save-option-m2` + `POST /api/continue-m2-analysis` + `GET /api/m2-results` + `GET /api/m2-final-plan` (`Server/main.py:739, 751, 791, 803`). Also fixes the `continue_m1_analysis` mis-named handler — see BUG-CODE-001.

---

### Group 5 — Graph data + events (cross-cutting)

#### `GET /api/v2/analyses/{analysis_id}/graphs/{kind}/{filename}`

- **Purpose:** Unified graph-data fetcher. Replaces the four near-identical `*-graph-data` endpoints.
- **Path params:**
  - `kind` ∈ `network` | `plan` | `metric2-network` | `metric2-plan`
  - `filename` ∈ allowlist (`connectivity-edge.json`, `node-data.json`, `cve-data.json`, `cve-in-node.json`, plan-graph derivatives).
- **Response 200:** the JSON payload.
- **Response 404:** `NOT_FOUND` (not a Python traceback — closes the existing 404 message-leak in `/api/plan-graph-data`).
- **Legacy:** `GET /api/graph-data/{filename}`, `/api/plan-graph-data/{filename}`, `/api/metric2-graph-data/{filename}`, `/api/metric2-plan-graph-data/{filename}` (`Server/main.py:380, 393, 407, 421`).

#### `GET /api/v2/analyses/{analysis_id}/events`

- **Purpose:** Server-sent events stream of graph-data file changes (powered by `watchfiles`).
- **Response 200:** `text/event-stream`. Events: `graph-update`, `plan-update`, `metric1-update`, `metric2-update`, each with the JSON path that changed.
- **Legacy:** `GET /api/graph-events` (`Server/main.py:859`).

---

### Group 6 — Diagnostics

#### `GET /api/v2/log`

- **Purpose:** Tail of `Logs/log.txt` for the local sysadmin.
- **Response 200:** `text/plain`. Optional `?lines=200`.
- **Legacy:** `GET /api/log` (`Server/main.py:77`).

---

## Legacy → v2 mapping (summary)

| Legacy v1 (37 routes) | v2 (≈18 routes) | Notes |
|---|---|---|
| `POST /api/upload` + `POST /api/generate-pddl` | `POST /api/v2/analyses` | atomic, one round-trip |
| `GET /api/download/netdomain`, `…/netproblem` | `GET …/pddl/{domain,problem}` | scoped to `analysis_id` |
| `GET /api/goals` | `GET …/goals` | unchanged |
| `POST /api/save-goal` | `PUT …/goal` | singular `goal`, schema-validated |
| `POST /api/build-optimal-plan` + `GET …/optimal-plan{,-json}` | `POST …/optimal-plan` | one endpoint, returns plan + cost |
| `GET /api/plan-explanation` | `GET …/optimal-plan/explanation` | SSE-capable |
| `POST /api/topk/config` + `POST /api/build-topk-plan` + 2 GETs | `POST …/topk-plan` | k in body |
| `POST /api/run-metric1-files` + `…/save-heuristic-m1` + `…/m1-analysis` + `GET /api/options-m1` | `POST …/metric1` | atomic |
| `POST /api/save-option` + `…/continue-m1-analysis` + `GET /api/m1-results` + `GET /api/cves` | `POST …/metric1/explanation` | option by index |
| `POST /api/save-goal-m2` + `…/save-heuristic-m2` + `…/m2-analysis` + `GET /api/options-m2` | `POST …/metric2` | atomic, goal actually used |
| `POST /api/save-option-m2` + `…/continue-m2-analysis` + 2 GETs | `POST …/metric2/explanation` | atomic |
| 4× `*-graph-data/{filename}` | `GET …/graphs/{kind}/{filename}` | unified |
| `GET /api/graph-events` | `GET …/events` | unchanged |
| `GET /api/log` | `GET /api/v2/log` | unchanged |
| `GET /` (FileResponse) | unchanged (still serves SPA shell) | not under `/api/v2` |

37 v1 routes → ~18 v2 routes. Counting only `/api/...` routes; the SPA-shell `GET /` is unchanged.

## Implementation notes for Phase 1

- All Pydantic models live in a new `Server/schemas.py` so they can be reused by tests.
- The legacy compatibility shim sits in `Server/legacy.py` and translates v1 calls into the v2 handlers; it logs a deprecation warning per call.
- `analysis_id` for Phase 0 / single-user mode is a constant (`"local"`) so existing on-disk paths under `Backend/pages/data/` continue to work without a multi-tenant rewrite. The id is still required in the URL so Phase 2 (multi-analysis) is a non-breaking change.
- Subprocess timeouts (FD 5 min, ForbidIterative 10 min, Metric2 30 min) are configurable via env vars `IEXAM_TIMEOUT_FD`, `IEXAM_TIMEOUT_FI`, `IEXAM_TIMEOUT_M2`.
