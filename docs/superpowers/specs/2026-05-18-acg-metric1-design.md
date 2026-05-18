# ACG Metric 1 — Design Specification

**Date:** 2026-05-18
**Mode:** ACG (Attack-Centric Graph)
**Status:** Draft for review

## Goal

Port Metric 1 (security configuration change analysis via attack-plan validation) from the legacy `/api/run-metric1-files` … `/api/m1-results` flow to the v2 API and ACG web UI. Behavior mirrors the legacy pipeline 1:1 — same scripts, same heuristic toggle, same option-selection step, same LLM-explained results. New surface area: typed v2 routes under `/api/v2/analyses/local/metric1/...`, an SSE progress stream for the multi-step analysis phase, and a new `Metric1.tsx` page mounted in the ACG mode.

## Relationship to Existing v2 Backend

The v2 backend already lives at `api/` (not `Server/`). It exposes the modular structure this spec plugs into:

- `api/main.py` — app factory + router includes.
- `api/core/errors.py` — `ApiException`, `NotFoundError`, `InputValidationError`, global handler with `{error: {code, message, details}}` envelope.
- `api/core/config.py` — `DATA_DIR`, `PDDL_DIR`, `PLAN_RESULTS_DIR`, etc.
- `api/routes/acg/{start,plan,pddl}.py` — APIRouters mounted at `/api/acg/...`.
- `api/services/acg/*_service.py` — pure-Python services (no FastAPI imports).
- `api/schemas/acg/start.py` — Pydantic models for ACG endpoints.
- `api/tests/conftest.py` — `client` fixture (`TestClient(create_app())`).
- `api/tests/acg/conftest.py` — `isolated_data_dir` fixture monkey-patching `DATA_DIR`/`PDDL_DIR`.

`Server/main.py` is the **legacy** monolith; it still serves the old `/api/...` routes used by the legacy React app, but new work lands in `api/`. The legacy Metric 1 routes (`/api/run-metric1-files` … `/api/m1-results`) stay untouched.

## Prerequisites

Metric 1 requires both:
1. A persisted current goal (`Backend/pages/data/goal.txt` non-empty).
2. A generated optimal plan (`Backend/pages/_build_plan/results/optimal_plan.json` exists).

Every Metric 1 route guards on both. The ACG nav item is disabled in the web app until `useDataset().pddl_ready && useGoals().current && useOptimalPlan().plan` are all truthy.

## API Contract

All routes under `/api/acg/metric1` (matches existing convention used by `start`, `plan`, `pddl` routers).

| Method | Path | Request | Response | Notes |
|---|---|---|---|---|
| POST | `/prepare` | — | `{ready: true}` | Runs `Backend/pages/handler/build_metric1_files.py`. Idempotent. |
| POST | `/heuristic` | `{choice: "with" \| "without"}` | `{saved: true}` | Writes `_metric1/data/heuristic_option.txt` (1 = without, 2 = with). |
| POST | `/options` | — | `{options: [{label: string, raw: string}]}` | Runs `_metric1/build_metric1_main.py` then `handler/pddl_option_m1.py`; zips `pddl_options_normalized.txt` with `pddl_options.txt`. |
| POST | `/option` | `{raw: string}` | `{saved: true}` | Validates `raw` against `pddl_options.txt`, writes `_metric1/data/user_selected_option.txt`. |
| POST | `/analyze` | — | **SSE** stream | See below. |
| GET | `/results` | — | `{explanation: string, cves: string[]}` | Reads `_metric1/metric1_output/results/explanations/all_explanations.txt` and `_metric1/data/cves.txt`. |

### SSE: `POST /analyze`

`Content-Type: text/event-stream`. Steps in order:

1. `solutions` — `_metric1/build_solutions_domain.py`
2. `validation` — `_metric1/build_validation_file.py`
3. `explanations` — `_metric1/build_llm_for_explanations.py`
4. `cves` — `_metric1/extract_cves.py`

Per step, two events:

```
event: step
data: {"step": "solutions", "status": "started"}

event: step
data: {"step": "solutions", "status": "completed"}
```

On failure:

```
event: step
data: {"step": "validation", "status": "error", "returncode": 1, "stderr_tail": "..."}
```

Stream then closes. On success of all four:

```
event: done
data: {"done": true}
```

Each subprocess runs with `timeout=120`. `TimeoutExpired` → `status: "error", error: "timeout"`.

### Error envelope

Routes raise subclasses of `api.core.errors.ApiException` → global handler returns the existing envelope `{error: {code, message, details}}`.

New subclasses live in `api/core/errors.py`:

- `Metric1PrereqError(ApiException)` — `status_code=409`, `code="metric1_prereq_missing"` — goal or optimal plan absent.
- `Metric1ScriptError(ApiException)` — `status_code=500`, `code="metric1_script_failed"` — any subprocess failure for prepare/options. `details` carries `{step, returncode, stderr_tail}`.
- `Metric1NoOptionsError(NotFoundError)` — `code="metric1_no_options"` — options script succeeded but produced empty `pddl_options.txt`.
- Heuristic-choice and option-validation failures use existing `InputValidationError`.
- Missing results use existing `NotFoundError` with message `"No Metric 1 results yet"`.

| Code | HTTP | When |
|---|---|---|
| `metric1_prereq_missing` | 409 | Goal or optimal plan absent. |
| `metric1_script_failed` | 500 | Subprocess nonzero exit. `details = {step, returncode, stderr_tail}`. |
| `validation_error` | 422 | `choice` not in `{with, without}`; `raw` not in `pddl_options.txt`. |
| `metric1_no_options` | 404 | Options script empty result. |
| `not_found` | 404 | `all_explanations.txt` does not yet exist. |

## Backend Structure

```
api/
├── main.py                              # MODIFY — include the new router
├── core/
│   └── errors.py                        # MODIFY — add Metric1PrereqError, Metric1ScriptError, Metric1NoOptionsError
├── routes/acg/
│   └── metric1.py                       # NEW — APIRouter (prefix /api/acg/metric1)
├── schemas/acg/
│   └── metric1.py                       # NEW — Pydantic models for Metric 1 requests/responses
├── services/acg/
│   └── metric1_service.py               # NEW — subprocess wrappers, file IO, SSE generator
└── tests/acg/
    ├── test_metric1_service.py          # NEW
    └── test_metric1_routes.py           # NEW
```

### `api/services/acg/metric1_service.py`

Pure-Python, no FastAPI imports. Reads paths from `api/core/config.py` (no new constants beyond `METRIC1_DIR = DATA_DIR.parent / "_metric1"` and `HANDLER_DIR = DATA_DIR.parent / "handler"` exported from config). Raises `ApiException` subclasses.

- `def check_prereqs() -> None` — raises `Metric1PrereqError` if `GOAL_FILE` empty or `PLAN_JSON` missing.
- `def prepare() -> None` — subprocess `handler/build_metric1_files.py`.
- `def set_heuristic(choice: Literal["with","without"]) -> None` — writes `_metric1/data/heuristic_option.txt`.
- `def generate_options() -> list[Option]` — runs `_metric1/build_metric1_main.py` then `handler/pddl_option_m1.py`; returns `list[{"label": str, "raw": str}]`.
- `def set_option(raw: str) -> None` — validates raw against `pddl_options.txt`, writes `user_selected_option.txt`.
- `def analyze_stream() -> Iterator[str]` — synchronous generator yielding SSE-formatted strings. Each step calls `subprocess.run(..., timeout=120, check=False, capture_output=True)`. On nonzero, yields `error` event and stops. Step order: `solutions`, `validation`, `explanations`, `cves`.
- `def read_results() -> dict[str, Any]` — returns `{"explanation": str, "cves": list[str]}`.

SSE helper inline:

```python
def _sse(event: str, data: dict) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"
```

### `api/routes/acg/metric1.py`

`router = APIRouter(prefix="/api/acg/metric1", tags=["acg-metric1"])`. A module-level `def _require_prereqs() -> None: metric1_service.check_prereqs()` is called from every route (or used as a `Depends`). Routes:

- Validate request body via Pydantic schemas from `api/schemas/acg/metric1.py`.
- Call the corresponding service function.
- For `/analyze`: return `StreamingResponse(metric1_service.analyze_stream(), media_type="text/event-stream")`. Prereq check runs synchronously before the stream is returned, so 409 surfaces as a normal JSON error.

No `subprocess`, no direct file IO inside routes.

### Subprocess invariants

- All scripts called with `sys.executable` (active `.iEXAM` venv).
- `cwd` set per legacy behavior (the `_metric1/` dir for analysis scripts; default for `handler/` scripts).
- `PYTHONPATH` extended with `Backend/` to mirror legacy `m1-analysis` route.
- `stdout`/`stderr` captured; truncated tail (last 4 KB) included in error details.
- Timeout: `timeout=120` per call. `TimeoutExpired` → `Metric1ScriptError` (or `error` SSE event during streaming).

## Web Structure

```
web/src/modes/acg/
├── pages/
│   └── Metric1.tsx                 # state-machine page
└── components/
    └── metric1/
        ├── PrepareGate.tsx
        ├── HeuristicPicker.tsx
        ├── OptionsList.tsx
        ├── AnalysisProgress.tsx
        └── ResultsView.tsx
```

### Page state machine

```
mounting
   │ usePrepareM1.mutate()
   ▼
heuristic_picker
   │ user picks with/without, clicks "Run"
   │ useSetHeuristicM1 → useOptionsM1
   ▼
option_picker
   │ user clicks an option
   │ useSetOptionM1
   ▼
analyzing  ── EventSource(/analyze) ──▶ progress UI
   │ on done event
   ▼
results
```

Transient states (`preparing`, `generating_options`, `saving_option`, `analyzing`) render spinners; errors surface via inline alert + toast.

### Hooks (`web/src/modes/acg/lib/api.ts`)

- `usePrepareM1()` — mutation, invalidates `[metric1, options]` and `[metric1, results]`.
- `useSetHeuristicM1()` — mutation, invalidates `[metric1, options]` and `[metric1, results]`.
- `useOptionsM1(enabled)` — query, key `[metric1, options]`.
- `useSetOptionM1()` — mutation, invalidates `[metric1, results]`.
- `useM1AnalysisStream()` — custom hook wrapping `EventSource`. Returns `{steps: Record<Step, StepState>, done: boolean, error?: StepError}` and a `start()` opener.
- `useM1Results(enabled)` — query, key `[metric1, results]`.

### Cross-mode cache invalidation

`useSetGoal` (from existing Plan page) gains an invalidation entry for `[metric1, *]` so that changing the goal forces Metric 1 to re-prepare. Mirrors the Top-K invalidation pattern in `docs/superpowers/specs/2026-05-17-acg-topk-design.md`.

### Tab gating

Nav lives in `web/src/components/shared/Sidebar.tsx`. Today the Metric 1 entry is hard-coded `disabledReason: "Available after a plan exists"`. This spec changes the Sidebar to compute `disabledReason` from `useDataset` + `useGoals` + `useOptimalPlan`:

- `!pddlReady` → "Available after PDDL is generated on Start"
- `!currentGoal` → "Pick a goal on the Plan page first"
- `!optimal.data?.plan` → "Generate an optimal plan first"
- otherwise → `undefined` (enabled)

Same gating reused for the Metric 2 entry (left untouched if Metric 2 isn't being built here, but the helper is shared).

### Results rendering

`<pre>` block for `explanation` (LLM output, plain text). `<ul>` of CVE strings, each rendered as a chip with the raw CVE id. No external links in this iteration (legacy parity).

## Data Flow Summary

1. Plan page completes → Metric 1 nav enables.
2. User opens Metric 1 → `Metric1.tsx` fires `prepare` on mount.
3. UI shows `HeuristicPicker`. User picks, clicks Run → `set_heuristic` → `generate_options`.
4. `OptionsList` renders normalized labels; raw text visible on row expand.
5. User clicks a row → `set_option`, transition to `analyzing`.
6. EventSource opens `/analyze`; UI ticks each step as `started` / `completed`.
7. On `done`, fetch `/results` and render.

Server-side files remain authoritative; the client rehydrates from GETs on remount.

## Testing

### Backend (pytest, runs via `pytest api/tests/...`)

Reuses `client` fixture from `api/tests/conftest.py` and `isolated_data_dir` fixture from `api/tests/acg/conftest.py`. Subprocess calls are stubbed by monkey-patching `subprocess.run` in `api.services.acg.metric1_service`.

`api/tests/acg/test_metric1_service.py`:
- `test_check_prereqs_passes_when_goal_and_plan_present`
- `test_check_prereqs_raises_when_goal_missing`
- `test_check_prereqs_raises_when_plan_missing`
- `test_prepare_invokes_build_files_script`
- `test_set_heuristic_writes_1_for_without`
- `test_set_heuristic_writes_2_for_with`
- `test_set_heuristic_rejects_unknown_choice`
- `test_generate_options_parses_normalized_and_raw_pairs`
- `test_generate_options_empty_raises_no_options`
- `test_set_option_rejects_raw_not_in_file`
- `test_analyze_stream_yields_started_completed_per_step`
- `test_analyze_stream_emits_error_event_and_stops_on_failure`
- `test_read_results_parses_explanation_and_cves`

`api/tests/acg/test_metric1_routes.py`:
- Happy path per endpoint with `TestClient`.
- Prereq guard returns 409 on every route when goal or plan missing.
- `/analyze` SSE smoke: consume stream, assert event sequence and final `done`.

### Frontend (vitest + @testing-library/react)

- `Metric1.test.tsx` — state-machine transitions (TanStack mocked).
- `OptionsList.test.tsx` — render and select.
- `AnalysisProgress.test.tsx` — feed a mock EventSource, assert tick progression and error rendering.
- `api.metric1.test.ts` — `useSetGoal` invalidates `[metric1, *]`.

### E2E

Out of scope for this slice — real planner E2E happens via manual verification step at the end of the plan.

Coverage target: ≥80% on `api/services/acg/metric1_service.py` and `api/routes/acg/metric1.py`.

## Out of scope

- Plan-diff visualization between original and post-mitigation plans.
- CVE → NVD external links.
- Metric 1 history / multi-run comparison.
- Refactoring `_metric1/*.py` scripts into in-process Python (still subprocess in this iteration).

## File touch list

**New:**
- `api/schemas/acg/metric1.py`
- `api/routes/acg/metric1.py`
- `api/services/acg/metric1_service.py`
- `api/tests/acg/test_metric1_service.py`
- `api/tests/acg/test_metric1_routes.py`
- `web/src/modes/acg/pages/Metric1.tsx`
- `web/src/modes/acg/components/metric1/PrepareGate.tsx`
- `web/src/modes/acg/components/metric1/HeuristicPicker.tsx`
- `web/src/modes/acg/components/metric1/OptionsList.tsx`
- `web/src/modes/acg/components/metric1/AnalysisProgress.tsx`
- `web/src/modes/acg/components/metric1/ResultsView.tsx`
- `web/src/modes/acg/components/metric1/__tests__/Metric1Page.test.tsx`
- `web/src/modes/acg/components/metric1/__tests__/OptionsList.test.tsx`
- `web/src/modes/acg/components/metric1/__tests__/AnalysisProgress.test.tsx`

**Modified:**
- `api/main.py` (include `routes.acg.metric1` router).
- `api/core/errors.py` (add `Metric1PrereqError`, `Metric1ScriptError`, `Metric1NoOptionsError`).
- `api/core/config.py` (add `METRIC1_DIR`, `HANDLER_DIR` constants).
- `web/src/modes/acg/lib/schemas.ts` (add Metric 1 Zod types)
- `web/src/modes/acg/lib/api.ts` (add Metric 1 hooks; extend `useSetGoal` to invalidate `[acg, metric1, *]`)
- `web/src/app/Router.tsx` (add `metric1` child route)
- `web/src/components/shared/Sidebar.tsx` (compute `disabledReason` for Metric 1 from dataset/goal/plan state)
