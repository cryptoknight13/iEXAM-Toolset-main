# ACG Metric 1 — Design Specification

**Date:** 2026-05-18
**Mode:** ACG (Attack-Centric Graph)
**Status:** Draft for review

## Goal

Port Metric 1 (security configuration change analysis via attack-plan validation) from the legacy `/api/run-metric1-files` … `/api/m1-results` flow to the v2 API and ACG web UI. Behavior mirrors the legacy pipeline 1:1 — same scripts, same heuristic toggle, same option-selection step, same LLM-explained results. New surface area: typed v2 routes under `/api/v2/analyses/local/metric1/...`, an SSE progress stream for the multi-step analysis phase, and a new `Metric1.tsx` page mounted in the ACG mode.

## Relationship to Phase-1 Plan

The phase-1 backend refactor (modular `Server/routes/`, `Server/services/`, `Server/schemas.py`, `Server/errors.py`, `Server/sse.py`, `Server/services/analysis.py`) is not yet implemented — `Server/` currently contains only `main.py`. This spec does **not** require all of phase-1 to land first. Instead it builds the minimal slice of that structure needed for Metric 1 (just the Metric 1 service, its route module, the Pydantic models it needs, a small `ApiError` helper, an `analysis.py` path resolver, and an inline SSE generator). When the rest of phase-1 lands, Metric 1's modules slot into the same locations without renames.

## Prerequisites

Metric 1 requires both:
1. A persisted current goal (`Backend/pages/data/goal.txt` non-empty).
2. A generated optimal plan (`Backend/pages/_build_plan/results/optimal_plan.json` exists).

Every Metric 1 route guards on both. The ACG nav item is disabled in the web app until `useDataset().pddl_ready && useGoals().current && useOptimalPlan().plan` are all truthy.

## API Contract (v2)

All routes under `/api/v2/analyses/local/metric1`.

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

Routes raise `ApiError` → global handler returns the phase-1 envelope `{error: {code, message, details, request_id}}`.

| Code | HTTP | When |
|---|---|---|
| `metric1_prereq_missing` | 409 | Goal or optimal plan absent. |
| `metric1_prepare_failed` | 500 | `build_metric1_files.py` nonzero exit. `details.stderr_tail` set. |
| `metric1_heuristic_invalid` | 400 | `choice` not in `{with, without}`. |
| `metric1_options_failed` | 500 | Options-generation script failed. |
| `metric1_no_options` | 404 | Script succeeded but produced empty `pddl_options.txt`. |
| `metric1_option_invalid` | 400 | `raw` does not match any line in `pddl_options.txt`. |
| `metric1_results_missing` | 404 | `all_explanations.txt` does not yet exist. |

## Backend Structure

```
Server/
├── main.py               # existing — include the new router
├── errors.py             # NEW (minimal) — ApiError + global handler + structured envelope
├── schemas.py            # NEW — Metric 1 Pydantic models live here for now
├── services/
│   ├── __init__.py       # NEW
│   ├── analysis.py       # NEW (minimal) — path resolver for Backend/pages/...
│   └── metric1.py        # NEW — subprocess wrappers, file IO, SSE generator
└── routes/
    ├── __init__.py       # NEW
    └── metric1.py        # NEW — FastAPI router + Pydantic validation
```

`errors.py`, `schemas.py`, `services/analysis.py` are intentionally tiny — they hold only what Metric 1 needs today, designed so the full phase-1 refactor can grow them without breaking imports.

### `Server/services/metric1.py`

Pure-Python, no FastAPI imports. Takes typed inputs, returns typed outputs, raises `ApiError`.

- `prepare() -> None`
- `set_heuristic(choice: Literal["with","without"]) -> None`
- `generate_options() -> list[Option]` where `Option = {"label": str, "raw": str}`
- `set_option(raw: str) -> None`
- `async def analyze_stream() -> AsyncIterator[SseEvent]` — yields `step` and `done`/`error` events. Each step calls `subprocess.run(..., timeout=120, check=False, capture_output=True)`. On nonzero return, yields `error` event and stops.
- `read_results() -> {"explanation": str, "cves": list[str]}`

All paths derive from `Server/services/analysis.py` resolver (single source of truth for `Backend/pages/...` layout).

### `Server/routes/metric1.py`

Includes a FastAPI dependency `require_optimal_plan()` shared by every route. Routes:
- Validate request body via Pydantic schemas in `Server/schemas.py`.
- Call the corresponding service function.
- For `/analyze`: return `StreamingResponse(metric1_service.analyze_stream(), media_type="text/event-stream")`. SSE event formatting is inline in `services/metric1.py` (one small helper that yields `event: <name>\ndata: <json>\n\n` strings) — no separate `Server/sse.py` module yet.

No `subprocess`, no direct file IO inside routes.

### Subprocess invariants

- All scripts called with `sys.executable` (use the active `.iEXAM` venv).
- `cwd` set per legacy behavior (the `_metric1/` dir).
- `PYTHONPATH` extended with `Backend/` to keep ForbidIterative-style imports working if any script needs them.
- `stdout`/`stderr` captured; truncated tail (last 4 KB) included in error details.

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

### Backend (pytest)

`tests/services/test_metric1.py`:
- `test_prepare_success`
- `test_prepare_missing_inputs_raises_prereq`
- `test_generate_options_parses_normalized_and_raw`
- `test_generate_options_empty_returns_no_options_error`
- `test_set_option_rejects_unknown_raw`
- `test_analyze_stream_emits_four_steps_in_order` (FAKE_PLANNER + FAKE_LLM)
- `test_analyze_stream_step_failure_halts`
- `test_read_results_parses_explanation_and_cves`

`tests/routes/test_metric1.py`:
- Happy path per endpoint with `TestClient`.
- Prereq guard returns 409 on every route when goal or optimal plan is missing.
- SSE smoke: consume `/analyze`, assert event sequence and final `done`.

### Frontend (vitest + @testing-library/react)

- `Metric1.test.tsx` — state-machine transitions (TanStack mocked).
- `OptionsList.test.tsx` — render and select.
- `AnalysisProgress.test.tsx` — feed a mock EventSource, assert tick progression and error rendering.
- `api.metric1.test.ts` — `useSetGoal` invalidates `[metric1, *]`.

### E2E

`tests/e2e/test_smoke.py` — full Metric 1 flow with real planner and stubbed LLM. Marked `slow`.

Coverage target: ≥80% on `Server/services/metric1.py` and `Server/routes/metric1.py`.

## Out of scope

- Plan-diff visualization between original and post-mitigation plans.
- CVE → NVD external links.
- Metric 1 history / multi-run comparison.
- Refactoring `_metric1/*.py` scripts into in-process Python (still subprocess in this iteration).

## File touch list

**New:**
- `Server/errors.py` (minimal `ApiError` + global handler)
- `Server/schemas.py` (Metric 1 request/response models)
- `Server/routes/__init__.py`
- `Server/routes/metric1.py`
- `Server/services/__init__.py`
- `Server/services/analysis.py` (path resolver)
- `Server/services/metric1.py`
- `tests/__init__.py`, `tests/conftest.py`
- `tests/services/test_metric1.py`
- `tests/routes/test_metric1.py`
- `web/src/modes/acg/pages/Metric1.tsx`
- `web/src/modes/acg/components/metric1/PrepareGate.tsx`
- `web/src/modes/acg/components/metric1/HeuristicPicker.tsx`
- `web/src/modes/acg/components/metric1/OptionsList.tsx`
- `web/src/modes/acg/components/metric1/AnalysisProgress.tsx`
- `web/src/modes/acg/components/metric1/ResultsView.tsx`
- `web/src/modes/acg/components/metric1/__tests__/*.test.tsx`

**Modified:**
- `Server/main.py` (include `routes.metric1` router and `errors.py` exception handler; legacy `/api/...metric1...` routes stay until Phase 3 cutover).
- `web/src/modes/acg/lib/schemas.ts` (add Metric 1 Zod types)
- `web/src/modes/acg/lib/api.ts` (add Metric 1 hooks; extend `useSetGoal` to invalidate `[metric1, *]`)
- `web/src/app/Router.tsx` (add `metric1` child route)
- `web/src/components/shared/Sidebar.tsx` (compute `disabledReason` for Metric 1 from dataset/goal/plan state)
