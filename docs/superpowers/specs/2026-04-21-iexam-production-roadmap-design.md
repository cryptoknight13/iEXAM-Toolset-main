# i-EXAM Production-Grade Roadmap — Design

**Status:** Draft
**Date:** 2026-04-21
**Owner:** rakeshpodder3@gmail.com
**Scope of this spec:** the overall phased roadmap + the detailed design for Phase 0 (Inventory & Triage). Phases 1, 3, 2, 4 will each get their own spec after Phase 0 completes.

---

## 1. Context

`i-EXAM-Toolset` is a network security analysis tool: a FastAPI backend + React frontend that takes a network topology (JSON describing nodes, edges, CVEs), runs PDDL AI planning (Fast Downward, ForbidIterative) to compute attack plans, and uses an OpenAI LLM to explain those plans. See `CLAUDE.md` for the current architecture.

**Current state (observed):**
- `Server/main.py` is ~900 lines with all 40+ routes in one file; duplicate handler names already present (e.g., `run_generate_pddl_script` defined twice).
- Analysis pipelines are chains of synchronous `subprocess.run()` calls — no concurrency, brittle error handling, state coordinated via loose files in `Backend/pages/data/` and `.../results/`.
- Frontend is a flat 4-tab SPA (Start / Plan / Metric1 / Metric2). No loading states / error states visible in code.
- No authentication, no user model, no database.
- Vendored `Backend/downward/` and `Backend/forbiditerative/` planner source trees bloat the repo.
- No tests, no CI, no structured logging (single `Logs/log.txt` via `logging` module).
- Dockerfile has known issues (`.venv` vs `.env`, healthcheck uses `curl` not installed).
- The app runs end-to-end but "sometimes not all APIs/options work, throws some errors." Intermittent failures are common.

## 2. Goals

Deliver a production-grade local desktop tool a single system administrator can rely on to analyze their own network, with architecture flexible enough to evolve into a small-team on-prem tool later.

**In scope:**
- Reliability (no intermittent failures on happy paths)
- Code maintainability (clean baseline, modular structure, tests for critical paths)
- UX quality (a sysadmin should find it pleasant, not painful, to use)
- Ease of install/demo (one-command setup, working Dockerfile)

## 3. Non-goals

- Multi-user auth / RBAC (deferred to a future "Phase B" spec)
- Multi-tenant SaaS, billing, cloud hosting (explicitly out of scope)
- Rewriting the PDDL planners themselves — they work, we just wrap them better
- Supporting new analysis types beyond the existing 4 flows
- Internationalization
- Mobile UI

## 4. Roadmap (phased sequence)

```
Phase 0 — Inventory & Triage                           [THIS SPEC]
  ↓
Phase 1 + Phase 3 in parallel (bound by API_CONTRACT)
  ├─ Phase 1: backend cleanup + stabilization
  └─ Phase 3: frontend rebuild
  ↓
Phase 2 — Async job runner + SQLite (deferred; pull in only if needed)
  ↓
Phase 4 — Distribution (installer, Dockerfile, README)
```

**Sequencing rationale:**

- **Phase 0 first** because fixing what we *think* is broken differs from what is broken. Inventory turns guesses into a list.
- **Phase 1 and 3 in parallel** because `API_CONTRACT.md` (a Phase 0 deliverable) locks the backend-frontend seam, so both tracks can proceed without drift.
- **Phase 2 deferred** because for a single-user local tool, a synchronous request model is adequate once Phase 1 adds proper error handling. Pull it in only if real use reveals concurrency/scale pain.
- **Phase 4 last** because packaging an unfinished product wastes effort.

Each phase ends in a shippable state: the tool works better after each, not just at the end.

## 5. Phase 0 Design

### 5.1 Approach

Two tracks, run sequentially.

**Track A — Claude-driven programmatic walkthrough (runs first).**
Claude starts the app locally, walks every flow end-to-end using the sample JSON files in `input_data/`, and runs a parallel static-analysis pass over the source tree.

**Track B — User-driven UX walkthrough (runs after A).**
Once Track A is complete and any blockers that prevented flows from completing are fixed, the user (rakeshpodder3@gmail.com) runs through each flow and dictates UX friction points, which Claude structures into the `BUGS.md` UX Friction section.

### 5.2 Track A — Programmatic walkthrough

**Runtime pass (using Playwright MCP tools):**

For each of the 4 flows (Start upload → Plan → Metric1 → Metric2), and for each sub-option (optimal plan, top-K plan, with/without heuristic), capture:

- Every HTTP error (non-2xx status, error body)
- Every browser console error/warning
- Every stuck/hung state (request > 60 s, UI without visible progress)
- Screenshots of every page state and every error state
- Network trace: ordered list of endpoints called, their payloads, their latency
- Any crashes/tracebacks in `Logs/log.txt`

**Static pass (parallel to the runtime walk):**

- Enumerate every route in `Server/main.py`; flag duplicates, dead routes, routes with no frontend caller.
- Walk every `.py` file under `Backend/pages/`; mark each as *live* (imported or invoked via subprocess) or *dead*.
- Walk every `.js` file under `Frontend/src/`; mark each as *reachable* (from `App.js`) or *dead*.
- Scan for commented-out code blocks > 5 lines, stale scripts (e.g. `pathcheck.py`, `reset_metrics.sh`), misnamed files (e.g. `dockerignore` missing the dot).
- Check `package.json` vs actual imports — list unused npm dependencies.
- Check `requirements.txt` vs actual imports — list unused pip deps.
- Check Dockerfile / docker-compose.yml for known issues.

### 5.3 Track B — User-driven UX walkthrough

The user runs through each of the 4 flows and records friction in free-form (spoken or typed). Claude structures the output. Expected categories:

- Unclear labels, buttons, or copy
- Missing feedback (no spinners, no success/error toasts)
- Confusing navigation or information architecture
- Unexplained domain concepts ("what is Metric1 actually measuring?")
- Any step that felt slow without explanation

### 5.4 Deliverables

All deliverables live in `docs/phase-0/` and are committed to git.

| File | Contents | Author |
|---|---|---|
| `BUGS.md` | All bugs/errors + UX friction, each with: ID, severity, flow, repro steps, observed behavior, expected behavior, suspected root cause (if known), screenshot path | Claude (bugs), user dictates (UX friction) |
| `CLEANUP.md` | Every dead file, duplicate route, commented block, unused dep, each with evidence (path + grep/import-graph proof) and a one-line recommendation (delete / move / rename) | Claude |
| `FLOWS.md` | For each of the 4 flows: purpose, user steps, API call sequence diagram, inputs, outputs, current pain points | Claude |
| `API_CONTRACT.md` | Draft v2 API for Phase 1 + 3: normalized routes, request/response JSON schemas, consistent error model, endpoint-to-flow mapping | Claude |
| `screenshots/` | All screenshots referenced by `BUGS.md` and `FLOWS.md` | Claude |

### 5.5 Severity scale (used in `BUGS.md`)

| Level | Meaning |
|---|---|
| **P0** | Crash, data loss, or flow-blocking failure on the happy path |
| **P1** | Flow-blocking failure on a non-happy path, or a major feature that silently produces wrong output |
| **P2** | Wrong behavior that is recoverable (e.g., double-clicks submit twice, stale state shown but fixable by reload) |
| **P3** | UX friction — nothing broken, but annoying / confusing / unpolished |

### 5.6 Exit criteria

Phase 0 is complete when **all** of the following hold:

1. Every one of the 4 flows has been walked end-to-end with each sub-option, and its bug count (possibly 0) is documented in `BUGS.md`.
2. `CLEANUP.md` accounts for every file under `Backend/pages/` and `Frontend/src/` as either live or dead, with evidence.
3. `API_CONTRACT.md` defines a request/response shape for every endpoint currently used by the frontend, and for any endpoints the flows need but don't currently have.
4. Track B has run: the user has added their UX friction list to `BUGS.md` under **UX Friction**.
5. All deliverables are committed to git.

### 5.7 What Phase 0 explicitly does NOT do

- No bug fixes beyond the minimum needed to unblock Track A (completing a flow end-to-end).
- No refactoring, no dead-code deletion — only cataloging.
- No UI changes.
- No API changes — `API_CONTRACT.md` is a draft, not yet implemented.

Bug fixing / cleanup / API implementation happen in Phase 1. Frontend rebuild happens in Phase 3.

## 6. Open Questions (to resolve during Phase 0)

- **Q1.** How many of the "sometimes fails" errors are intermittent vs reproducible? Track A's runtime pass will answer this by running each flow multiple times.
- **Q2.** Is the draft `API_CONTRACT.md` stable enough to freeze before Phase 1 + 3 start, or should it be revised once under the pressure of real implementation? Default: freeze it, allow revision only via explicit change request.

## 7. Acceptance

This spec is accepted for Phase 0 execution once the user reviews and approves it. Phases 1, 3, 2, 4 each require their own spec and approval before execution.
