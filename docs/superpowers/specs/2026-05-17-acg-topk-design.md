# ACG Top-K Plan Mode — Design

**Date:** 2026-05-17
**Status:** Draft → awaiting user approval
**Scope:** Add Top-K attack-plan enumeration to the ACG (Attack Chain Generation) Plan page, alongside the existing Optimal plan flow.

---

## 1. Purpose

The current Plan page returns one optimal attack plan via Fast Downward + `astar(lmcut())`. For security review, analysts also need to see the **next-best alternatives** — different exploit paths the attacker could take if the optimal one is blocked. This is a classic Top-K planning problem.

ForbidIterative (`Backend/forbiditerative/`) is already vendored in the repo and exposes `planners.plan_topk(domain, problem, number_of_plans_bound=k)`. The legacy `Backend/pages/_build_plan/build_topk_plan.py` proves the call shape works end-to-end. This spec wires that capability into the rebuilt ACG stack (FastAPI `api/` + React `web/`).

## 2. User flow

1. User lands on `/acg/plan` after generating PDDL on Start.
2. Shared goal picker at the top of the page (already exists, hoisted out of the Optimal section).
3. Tab strip below picker: **Optimal | Top-K**, default Optimal.
4. On the Top-K tab:
   - Numeric input for K (default **2**, min 1, max **10**).
   - **Run Top-K** button → calls planner.
   - Result: list of plan cards (left column) — each shows index, cost, step count, "uses N CVEs". Click selects.
   - Selected plan shows step list + **Explain** button (right column).
   - `GraphPreview` (shared above tabs) highlights the **selected** plan only.
   - If `k_returned < k_requested`, banner: "Only N distinct plans exist for this goal."
   - Stale banner if `topk.goal !== currentGoal`.
5. Switching back to Optimal tab restores its highlights — Optimal vs Top-K never overlap visually.

## 3. Backend

### 3.1 New service — `api/services/acg/topk_service.py`

Mirrors `plan_service.py`. Imports `_extract_highlights` directly from `plan_service` (no module split — keeps the diff small). `_read_plan_steps` is not needed: ForbidIterative returns pre-parsed `{"cost", "actions"}` plan dicts.

```python
RESULTS_FILE = PLAN_RESULTS_DIR / "topk_plans.json"
EXPLANATIONS_DIR = PLAN_RESULTS_DIR / "topk_explanations"
TOPK_TIMEOUT_SECONDS = 180  # ForbidIterative is slower than Fast Downward

K_MIN = 1
K_MAX = 10
K_DEFAULT = 2

def run_topk(k: int) -> dict: ...
def get_last_topk() -> dict | None: ...
def topk_exists() -> bool: ...
def clear_topk() -> None: ...      # called from plan_service.set_goal + clear_goal + pddl_service clear
def clear_topk_explanation(index: int) -> None: ...
```

`run_topk` responsibilities:
- Validate `K_MIN ≤ k ≤ K_MAX`; reject otherwise via `InputValidationError`.
- Validate goal set + PDDL exists (reuse `plan_service` checks).
- Add `Backend/forbiditerative/` to `sys.path` (one-time, at module import) so `from forbiditerative import planners` resolves.
- Call `planners.plan_topk(domain_file=Path, problem_file=Path, number_of_plans_bound=k, timeout=TOPK_TIMEOUT_SECONDS, suppress_planner_output=True)`.
- ForbidIterative spawns its planner via `subprocess` internally and writes plans to a temp results file. The returned dict has `{"plans": [{"cost": int, "actions": [str, ...]}, ...], "planner_output": str, "planner_error": str}`.
- If `result is None` or `result["plans"]` is empty → `InputValidationError("Planner produced no plans")` (include `planner_error` tail if present).
- For each plan in `result["plans"]` (in returned order; planner emits cost-ascending): wrap with `_extract_highlights(plan["actions"], goal_name)`, build per-plan dict with `index` (0-based), `steps = plan["actions"]`, `step_count`, `cost`, `highlights`.
- Write aggregate to `RESULTS_FILE`.
- Clear any stale per-plan explanations in `EXPLANATIONS_DIR`.

### 3.2 Result shape

```json
{
  "goal": "Web Server A",
  "goal_node_id": "n3",
  "k_requested": 5,
  "k_returned": 4,
  "domain": "/.../NetDomain.pddl",
  "problem": "/.../newNetProblem.pddl",
  "plans": [
    {
      "index": 0,
      "steps": ["(attacker-has-access-to-...)", ...],
      "step_count": 7,
      "cost": 12,
      "highlights": {
        "node_ids": ["n0", "n2", "n3"],
        "edge_ids": ["e1", "e4"],
        "cve_ids": ["CVE-2024-1234"],
        "goal_node_id": "n3"
      }
    }
  ]
}
```

Plans are sorted by `cost` ascending (planner default), then index.

### 3.3 Routes — `api/routes/acg/plan.py`

Add to the existing router:

| Method | Path                                        | Body            | Response             |
|--------|---------------------------------------------|-----------------|----------------------|
| POST   | `/api/acg/plan/topk`                        | `{k: int}`      | `TopKResult`         |
| GET    | `/api/acg/plan/topk`                        | —               | `TopKResult` or 404  |
| POST   | `/api/acg/plan/topk/{index}/explain`        | —               | `PlanExplanation`    |
| GET    | `/api/acg/plan/topk/{index}/explain`        | —               | `PlanExplanation` or 404 |

Invalid index → 404. K out of range → 422 via `InputValidationError`.

### 3.4 Schemas — `api/schemas/acg/start.py`

Add:

```python
class TopKPlan(BaseModel):
    index: int
    steps: list[str]
    step_count: int
    cost: int | None
    highlights: PlanHighlights

class TopKResult(BaseModel):
    goal: str | None
    goal_node_id: str | None
    k_requested: int
    k_returned: int
    plans: list[TopKPlan]

class RunTopKRequest(BaseModel):
    k: int = Field(default=2, ge=1, le=10)
```

### 3.5 LLM — extend `llm_service.py`

Add `generate_topk_explanation(index: int, force: bool = False) -> dict` and `get_cached_topk_explanation(index: int) -> dict | None`. Cache file path: `EXPLANATIONS_DIR / f"plan_{index}.json"`. Reuse `_build_prompt(plan)` unchanged — it already accepts any plan dict with `goal`, `cost`, `step_count`, `steps`, `highlights.cve_ids`. Cache key includes `goal` and `index`; mismatch invalidates.

### 3.6 Cascade clears

- `plan_service.set_goal` → also call `topk_service.clear_topk()`.
- `plan_service.clear_goal` → already clears optimal artifacts; add topk clear.
- `pddl_service.clear_pddl` (or equivalent on regenerate) → add topk clear.

## 4. Frontend

### 4.1 Plan page refactor — `web/src/modes/acg/pages/Plan.tsx`

Restructure:

```
Header
GoalPicker                ← hoisted out of Optimal section
GraphPreview              ← highlights from active tab
TabStrip [Optimal | Top-K]
  ├── OptimalPanel        ← new component, current Optimal-section body
  └── TopKPanel           ← new component (see 4.2)
```

`Plan.tsx` owns: `currentGoal`, `activeTab`, `selectedTopKIndex`. Computes `highlights` based on `activeTab`:

- Optimal tab → existing logic.
- Top-K tab → highlights from `topk.data.plans[selectedTopKIndex].highlights` (or `{goalNodeId}` if no plan yet).

### 4.2 `TopKPanel.tsx`

Layout:

```
┌──────────────────────────────────────────────┐
│ K: [ 2 ]  [Run Top-K]                        │
│                                              │
│ ┌────────────────┐  ┌────────────────────┐  │
│ │ Plan #0  cost 8│  │ Steps for plan #0  │  │
│ │ 5 steps · 2 CVE│  │ 1. (attacker-...)  │  │
│ │ ◉ selected     │  │ 2. ...             │  │
│ ├────────────────┤  │                    │  │
│ │ Plan #1  cost 9│  │ [Explain]          │  │
│ │ 6 steps · 3 CVE│  │ <explanation>      │  │
│ └────────────────┘  └────────────────────┘  │
└──────────────────────────────────────────────┘
```

State: `k` (controlled input), `selectedIndex` (lifted to parent so graph syncs).

Empty/edge states:
- `pddlReady === false` → already gated at Plan page level (existing).
- No `currentGoal` → "Set a goal above first."
- No topk data yet → "Click Run Top-K to enumerate alternative attack plans."
- `topk.data.goal !== currentGoal` → stale banner with re-run prompt.
- `k_returned < k_requested` → info banner.
- Mutation error → red text under Run button (mirror existing pattern).

### 4.3 Hooks — `web/src/modes/acg/lib/api.ts`

```ts
useTopK(enabled: boolean)                    // GET  /api/acg/plan/topk
useRunTopK()                                  // POST /api/acg/plan/topk
useTopKExplanation(index, enabled)            // GET  /api/acg/plan/topk/{i}/explain
useGenerateTopKExplanation()                  // POST /api/acg/plan/topk/{i}/explain
```

Cache invalidation:
- `useRunTopK` onSuccess → invalidate `["acg","plan","topk"]` and all `["acg","plan","topk","explain"]` keys.
- `useSetGoal` onSuccess → invalidate topk + topk_explanations alongside optimal.
- `useGeneratePDDL` cascade → add topk.

### 4.4 Schemas — `web/src/modes/acg/lib/schemas.ts`

Mirror backend `TopKPlan`, `TopKResult`. Reuse existing `PlanHighlightsSchema`.

## 5. Error handling

| Failure                              | Behavior                                                   |
|--------------------------------------|------------------------------------------------------------|
| `k` out of range                     | 422 `InputValidationError`, UI shows under input           |
| No goal set                          | 422, UI shows "Set goal first"                             |
| PDDL missing                         | 422, UI redirects user to Start (existing pattern)         |
| `forbiditerative` import error       | 422 `"ForbidIterative not installed"`, surface hint        |
| Planner timeout (`TOPK_TIMEOUT_SECONDS`) | 422 with elapsed time, UI shows "Planner exceeded 180s" |
| Planner returns empty list           | 422 "Planner produced no plans" — likely unsat goal        |
| Explain on invalid index             | 404                                                        |
| LLM missing key                      | Existing `LLMNotConfigured` propagates                     |

## 6. Testing

Manual end-to-end on the bundled example dataset:

1. Start app, load example, generate PDDL.
2. Go to `/acg/plan`, set goal "Web Server A".
3. Switch to Top-K tab, K=2, Run.
4. Expect 2 plans listed, costs ascending, first selected by default.
5. Graph highlights only plan #0; click plan #1 → highlights swap.
6. Explain plan #0 → LLM text renders, model name shown. Refresh page → cached.
7. Change goal → Top-K data clears, banner prompts re-run.
8. Set K=10 on a small dataset → expect `k_returned < 10` banner.
9. Set K=11 → input is clamped client-side; if bypassed, server returns 422.

Automated: unit test `_extract_highlights` already covered. Add `test_topk_service.py` mocking `planners.plan_topk` to verify result shape + clamping. Skip integration tests for ForbidIterative (slow, env-dependent).

## 7. Out of scope

- Side-by-side plan comparison UI (deferred — covered by single-plan selector).
- Per-plan cost optimization, plan-diversity tuning (use ForbidIterative defaults).
- A separate "validation mode" page (validation runs use K=2 through the same code path).
- Cross-plan summary LLM call (per-plan only).

## 8. Open questions

None at design time.
