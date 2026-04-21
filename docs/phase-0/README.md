# Phase 0 — Inventory & Triage

This directory is the output of Phase 0, the inventory and triage pass of the i-EXAM production-grade roadmap. See `docs/superpowers/specs/2026-04-21-iexam-production-roadmap-design.md` for context.

## Files

- `BUGS.md` — every bug and UX friction point found, with severity (P0–P3), repro steps, and screenshots
- `CLEANUP.md` — every dead file, duplicate route, and stale artifact, with evidence
- `FLOWS.md` — the 4 current user flows with API call sequences and pain points
- `API_CONTRACT.md` — draft v2 API contract to be frozen before Phase 1 + 3

## Exit Criteria

Check each box when the corresponding item is complete:

- [ ] All 4 flows walked end-to-end with each sub-option, documented in `FLOWS.md`
- [ ] `CLEANUP.md` accounts for every file under `Backend/pages/` and `Frontend/src/` as live or dead
- [ ] `API_CONTRACT.md` defines request/response shape for every endpoint used by the frontend
- [ ] Track B complete: user UX friction added to `BUGS.md` under the UX Friction section
- [ ] All deliverables committed to git
