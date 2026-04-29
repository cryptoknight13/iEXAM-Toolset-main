# Phase 0 — Inventory & Triage

This directory is the output of Phase 0, the inventory and triage pass of the i-EXAM production-grade roadmap. See `docs/superpowers/specs/2026-04-21-iexam-production-roadmap-design.md` for context.

## Files

- `BUGS.md` — every bug and UX friction point found, with severity (P0–P3), repro steps, and screenshots
- `CLEANUP.md` — every dead file, duplicate route, and stale artifact, with evidence
- `FLOWS.md` — the 4 current user flows with API call sequences and pain points
- `API_CONTRACT.md` — draft v2 API contract to be frozen before Phase 1 + 3

## Exit Criteria

- [x] All 4 flows walked end-to-end with each sub-option, documented in `FLOWS.md`
  - Flow 1 (Upload + PDDL) — `FLOWS.md:7-52`, trace `api-traces/flow1.txt`
  - Flow 2 (Plan: Optimal + Top-K) — `FLOWS.md:53-107`, trace `api-traces/flow2.txt`
  - Flow 3 (Metric1 with/without heuristic) — `FLOWS.md:108-165`, trace `api-traces/flow3.txt`
  - Flow 4 (Metric2 with/without heuristic) — `FLOWS.md:166-end`, trace `api-traces/flow4.txt`
  - Re-run pass for intermittent failures — `api-traces/rerun.txt`

- [x] `CLEANUP.md` accounts for every file under `Backend/pages/` and `Frontend/src/` as live or dead
  - Route table: 37/37 backend routes classified (live / duplicate name / dead)
  - Python files under `Backend/pages/`: live + 3 confirmed dead + 4 suspected dead
  - JS/JSX files under `Frontend/src/`: live + 3 dead + 1 dead CSS + 1 dead PNG
  - Dependencies: 0 unused pip, 1 unused npm (`react-draggable`)
  - Stale scripts and config: 4 stale shell scripts, 1 mis-named `dockerignore`

- [x] `API_CONTRACT.md` defines request/response shape for every endpoint used by the frontend
  - 37 v1 routes mapped to ~18 v2 routes
  - Per-endpoint: purpose, request body / params, response 2xx body, error codes, legacy line reference
  - Closes BUG-API-001/002/003/004, BUG-CODE-001/004, BUG-LLM-001 at the API boundary

- [ ] Track B complete: user UX friction added to `BUGS.md` under the UX Friction section
  - **Deferred to start of Phase 3.** Programmatic Track A discovered 12 functional bugs (P0=1, P1=3, P2=9, P3=1) including two flow-blockers (BUG-PLANNER-001, BUG-CODE-004) that mean the Metric2 UI cannot currently complete a happy-path walkthrough. Running Track B before those fixes would generate UX friction items that are downstream of broken backend behavior, not real friction. Track B is rescheduled to the start of Phase 3 (frontend rebuild) where the Phase 1 backend fixes will already be in place.

- [x] All deliverables committed to git
  - All four documents (`BUGS.md`, `CLEANUP.md`, `FLOWS.md`, `API_CONTRACT.md`) and all five API trace files are committed. See `git log --oneline -- docs/phase-0/`.

## Outstanding before Phase 1 starts

1. **Rotate the leaked NVIDIA API key** `nvapi-bUGk…fsKRN` at the NVIDIA Integrate console. The key was committed at baseline and shared in transcripts; it must be revoked even though the in-tree value has been replaced with `os.environ.get(...)`. Tracked as the unresolved half of `BUG-SEC-001`.
2. **Schedule Track B** for the start of Phase 3 (see deferral note above).
3. **Decide:** are BUG-CODE-002 (case-sensitive `_start_i_EXAM` directory rename) and BUG-CONFIG-001 (`dockerignore` → `.dockerignore`) handled in Phase 1 with the rest of the backend cleanup, or grouped into a separate "platform parity" task?
