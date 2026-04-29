# i-EXAM Phase 1 — Backend Cleanup & Stabilization — Design

**Status:** Draft pending user approval
**Date:** 2026-04-29
**Owner:** rakeshpodder3@gmail.com
**Predecessor:** `docs/superpowers/specs/2026-04-21-iexam-production-roadmap-design.md` (overall roadmap), `docs/phase-0/` (inventory + v2 API contract)

---

## 1. Goal

Implement the v2 API contract from Phase 0, fix every Phase-0 backend bug, refactor `Server/main.py` into a modular tree, and add per-endpoint integration tests — without breaking the existing frontend (which keeps working through a legacy compatibility shim until Phase 3).

After Phase 1:
- The backend is the contract Phase 3 builds against.
- Every Phase-0 bug (P0–P3) has a passing regression test.
- The legacy `/api/...` routes still work (via shim) so the existing React app keeps demoing.
- Dead code, duplicate handlers, and the misnamed `dockerignore` are gone.

## 2. Non-goals (explicit, to keep scope tight)

- Frontend changes (Phase 3).
- Async job runner / SQLite (Phase 2).
- Vendored planner repo hygiene — `Backend/downward/`, `Backend/forbiditerative/` stay in-tree (Phase 4).
- Dockerfile fixes for the `.venv`/`.env` and missing-curl issues (Phase 4); only the `dockerignore` rename lands here.
- Multi-user, auth, multi-tenant — out of the entire roadmap.
- Real-LLM determinism testing — covered only by the slow smoke test.

## 3. Decisions locked from brainstorming

| # | Question | Choice |
|---|---|---|
| Q1 | Long-running execution model for Metric2 | **(B) Synchronous + SSE progress events** |
| Q2 | Refactor depth | **(B) Modular split + service layer** |
| Q3 | Test target | **(B) Per-endpoint integration + service units + regression tests** |
| Q4 | Boundary with adjacent phases | Vendored planners + Dockerfile = Phase 4. Dead-code deletion + `dockerignore` rename = Phase 1. |
| Q5 | Sequencing | **(A) Vertical slicing — endpoint by endpoint** |

## 4. Architecture

```
Server/
├── main.py            # FastAPI app factory, CORS, SPA mount, router includes
├── schemas.py         # All Pydantic request/response models
├── errors.py          # ApiError + global handler → {error: {code,message,details,request_id}}
├── sse.py             # SSE helpers: progress + result + error events
├── legacy.py          # Compat shim: every legacy /api/* route → new handler
├── routes/
│   ├── analyses.py    # POST /api/v2/analyses, GET …/pddl/*, GET …/goals
│   ├── plan.py        # PUT …/goal, POST …/optimal-plan, GET …/explanation, POST …/topk-plan
│   ├── metric1.py     # POST …/metric1, POST …/metric1/explanation
│   ├── metric2.py     # POST …/metric2 (SSE), POST …/metric2/explanation
│   ├── graphs.py      # GET …/graphs/{kind}/{filename}, GET …/events
│   └── diagnostics.py # GET /api/v2/log
└── services/
    ├── pddl.py        # generate domain+problem from JSON, modify_goal (in-process)
    ├── planner.py     # run Fast Downward / ForbidIterative; required timeout=
    ├── llm.py         # NVIDIA Integrate client; mockable; guards empty-choices chunks
    ├── metric1.py     # M1 pipeline (options + explanation)
    ├── metric2.py     # M2 pipeline (A* with attempt cap + SSE progress)
    └── analysis.py    # filesystem layout under Backend/pages/ — single source of truth
```

**Boundary rules**

- `routes/` files only: validate via `schemas`, call services, return models. No `subprocess`, no direct file IO.
- `services/` files: no FastAPI imports. Take typed inputs, return typed outputs, raise `ApiError` on domain failures.
- `analysis_id` is hardcoded `"local"` in Phase 1 — paths under `Backend/pages/data/` unchanged. URL parameter present so Phase 2/B is non-breaking.
- The SPA continues to serve from `Frontend/build/` via `main.py` — unchanged.

**Dependencies (no new heavy deps)**
- `pydantic` — already present.
- `pytest`, `pytest-asyncio`, `httpx` — added for tests.
- No new runtime deps.

## 5. Data flow (one slice end-to-end)

`POST /api/v2/analyses/local/optimal-plan`:

```
HTTP request
  ↓
routes/plan.py::build_optimal_plan
  • Pydantic validates body → BuildOptimalPlanIn (currently empty)
  • services.pddl.ensure_problem_with_goal("local")
      reads Backend/pages/data/goal.txt
      runs modify_goal logic IN-PROCESS (no subprocess hop)
      writes Backend/pddl/newNetProblem.pddl
      raises ApiError(NOT_FOUND) on missing goal
  • services.planner.run_optimal(domain, problem, timeout=300)
      subprocess.run() with timeout
      TimeoutExpired → ApiError(PLANNER_TIMEOUT)
      returncode != 0 → ApiError(PLANNER_FAILED)  (stderr logged, NOT returned)
      parses sas_plan → list[str] + cost
  • Returns BuildOptimalPlanOut(plan=[...], cost=2)
  ↓
errors.py::api_error_handler  (FastAPI exception handler)
  • ApiError → JSONResponse with structured envelope
  • anything else → 500 INTERNAL_ERROR with only request_id (no traceback leak)
  ↓
HTTP response
```

**SSE variant (Metric2):**

```
POST /api/v2/analyses/local/metric2  (Accept: text/event-stream)
  ↓
routes/metric2.py::run_metric2 returns StreamingResponse
  ↓
async generator yields:
  event: progress  data: {"step": "generate_pddl", "elapsed_s": 2}
  event: progress  data: {"step": "run_planner",   "elapsed_s": 4}
  event: progress  data: {"step": "run_planner",   "elapsed_s": 12}
  …
  event: result    data: {"options": [...]}
or on failure:
  event: error     data: {"error": {"code": "PLANNER_TIMEOUT", ...}}
```

Progress events come from `services/metric2.py::run_with_progress(...)`. The route file only wraps the generator.

## 6. Bug closures (every Phase-0 bug)

| Bug | Severity | Closure |
|---|---|---|
| BUG-SEC-001 — hardcoded NVIDIA keys | P0 | Already redacted. `services/llm.py` startup check fails loudly if `NVIDIA_API_KEY` is missing. (Key rotation at NVIDIA console remains user action.) |
| BUG-API-001 — generate-pddl traceback leak | P1 | Global `api_error_handler` strips stderr/traceback from response. |
| BUG-API-002 — no subprocess timeout | P1 | `services/planner.py` requires `timeout=` arg. Mypy enforces. |
| BUG-API-003 — save-goal silent None coercion + traceback | P2 | `SaveGoalIn(goal: str)` rejects missing field with 422. |
| BUG-API-004 — save-option 200-with-error + raw-string footgun | P2 | `SaveOptionIn(option_id: int)`. Server resolves to raw PDDL. 422 on out-of-range. |
| BUG-CODE-001 — continue-m2-analysis mis-named handler | P1 | Function moves to `routes/metric2.py::continue_m2_analysis`. |
| BUG-CODE-002 — `_start_i_EXAM` case mismatch | P2 | Renamed to `_start_iexam` in cleanup commit. All paths updated. |
| BUG-CODE-003 — `clean-result.py` invoked but missing | P2 | Reset moves into `services/analysis.py::reset_analysis`. |
| BUG-CODE-004 — Metric2 ignores user goal | P2 | `services/metric2.py` reads `data/goal.txt` and resolves via the (uncommented) mapping. |
| BUG-LLM-001 — stream chunk crash on empty `choices` | P1 | `services/llm.py::stream_completion` guards `if chunk.choices:`. |
| BUG-PLANNER-001 — Metric2 ForbidIterative `--search` parse fail → infinite retry | P1 | (a) `services/planner.py` quotes/escapes `--search` correctly. (b) `MeSearch` cap drops to `attempts == 3` counting attempts (not solutions). |
| BUG-CONFIG-001 — `dockerignore` missing leading dot | P3 | Renamed in cleanup commit. |
| BUG-STARTUP-001 — `/styles.css` 404 every page load | P3 | One-line `Frontend/public/index.html` edit. |

## 7. Testing strategy

```
tests/
├── conftest.py            # TestClient, tmp analysis dir, FAKE_LLM/FAKE_PLANNER toggles
├── services/
│   ├── test_pddl.py
│   ├── test_planner.py
│   ├── test_llm.py
│   ├── test_metric1.py
│   ├── test_metric2.py
│   └── test_analysis.py
├── routes/
│   ├── test_analyses.py
│   ├── test_plan.py
│   ├── test_metric1.py
│   └── test_metric2.py    # SSE: collect events, assert final result
├── regression/
│   └── test_phase0_bugs.py # one test per bug, exact Phase-0 repro
└── e2e/
    └── test_smoke.py       # all 4 flows, LLM-stubbed, marked `slow`
```

**Test doubles**
- `FAKE_LLM=1` — `services/llm.py` returns canned responses from `tests/fixtures/llm/*.json`. Default in tests.
- `FAKE_PLANNER=1` — `services/planner.py` returns canned `sas_plan` files from `tests/fixtures/planner/*.txt`. Default except smoke.

**Test count target:** ~50.
- 12 service unit tests
- 24 route integration tests
- 13 regression tests
- 1 smoke test

**Out of scope for tests in Phase 1**: frontend, real LLM, perf/load.

## 8. Slice sequence (the work order writing-plans expands)

| # | Slice | Closes |
|---|---|---|
| 0 | Shared infra (`errors.py`, `schemas.py` skeleton, `services/analysis.py`, conftest, FAKE_* scaffolding) | foundation |
| 1 | Slice A — Upload + PDDL | BUG-API-001 |
| 2 | Slice B — Plan: goal + optimal | BUG-API-002, BUG-API-003 |
| 3 | Slice C — Plan: topk | (folds 4 v1 routes into 1) |
| 4 | Slice D — Metric1 | BUG-API-004, BUG-LLM-001 |
| 5 | Slice E — Metric2 (SSE) | BUG-CODE-001, BUG-CODE-004, BUG-PLANNER-001 |
| 6 | Slice F — Graphs + diagnostics | (no new bug closures) |
| 7 | Cleanup commit | BUG-CODE-002, BUG-CODE-003 (verify), BUG-CONFIG-001, BUG-STARTUP-001; dead Python/JS deletion; drop `react-draggable`; remove duplicate handler-name groups |
| 8 | Smoke + exit doc | — |

**Each slice's task template (writing-plans expands these to bite-sized steps):**

1. Write Pydantic schemas in `schemas.py`
2. Write failing route integration tests
3. Write failing service unit tests
4. Implement service module
5. Implement route handler
6. Run tests — green
7. Wire up legacy adapter in `legacy.py`
8. Add regression test for any bug this slice closes
9. Run full suite — green
10. Commit

**Estimated commits:** ~70 across all slices.

## 9. Phase 1 exit criteria

1. All 13 Phase-0 bugs have a regression test that passes.
2. Every v2 endpoint has happy-path + error-path integration tests.
3. Smoke test passes against the real (LLM-stubbed, planner-real) server with the sample input.
4. `http://localhost:8000/` still loads the existing React SPA, and Flow 1 + Flow 2 still complete via the legacy shim.
5. `docs/phase-1/EXIT.md` exists and lists what shipped, what's deferred, what user-actions remain.

## 10. Risks

- **Risk:** in-process `modify_goal` rewrite hits a corner case the original subprocess script didn't.
  **Mitigation:** start with a byte-for-byte port + a regression test that compares against the v1 subprocess output on the sample input.

- **Risk:** ForbidIterative `--search` argument fix turns out to be a planner-binary mismatch, not just a quoting issue.
  **Mitigation:** Slice E starts with a planner-binary-version probe. If it's a binary mismatch, scope expands to "rebuild forbiditerative from source" — caught early, not at slice end.

- **Risk:** SSE behaves differently between FastAPI's TestClient and a real browser.
  **Mitigation:** smoke test uses a real `httpx` client against a live `uvicorn` instance, not TestClient, so SSE is exercised end-to-end at least once per slice that uses it.

- **Risk:** legacy shim drift — v1 callers find a contract mismatch we missed.
  **Mitigation:** for every legacy route, the integration test pair includes one assertion that the shim response matches the captured v1 response from `docs/phase-0/api-traces/`.

## 11. Open questions

- **OQ1:** Should Phase 1 add a `pre-commit` hook (ruff + mypy) or defer to Phase 4? Default: defer. Reason: hooks slow down the iteration in this phase; we run `pytest -q` instead before each commit, and lint at end-of-slice.

- **OQ2:** Should the smoke test be in CI from day 1? There is no CI today. Default: no — smoke runs locally, CI is a Phase 4 concern.
