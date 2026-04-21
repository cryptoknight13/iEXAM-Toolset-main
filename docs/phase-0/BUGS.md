# BUGS.md — i-EXAM Phase 0 Findings

## Severity Scale

| Level | Meaning |
|---|---|
| **P0** | Crash, data loss, or flow-blocking failure on the happy path |
| **P1** | Flow-blocking failure on a non-happy path, or a major feature silently producing wrong output |
| **P2** | Wrong behavior that is recoverable (e.g., double-click submits twice, stale state fixable by reload) |
| **P3** | UX friction — nothing broken, but annoying / confusing / unpolished |

## Summary (fill in at end of Track A)

| Severity | Count |
|---|---|
| P0 | 1 |
| P1 | _ |
| P2 | _ |
| P3 | 1 |

---

## Bugs (Track A — programmatic walkthrough)

### BUG-SEC-001 — Hardcoded NVIDIA Integrate API keys in source

- **Severity:** P0 (security / secret exposure)
- **Flow:** N/A — repository-wide. Affects Flow 3 (Metric1) and Flow 4 (Metric2) LLM calls.
- **Repro steps:**
  1. Check out the baseline commit `2bb4f40` ("chore: baseline commit of existing i-EXAM codebase").
  2. Open `Backend/pages/handler/build_api.py`.
  3. Observe that lines 27 and 68 (original baseline) embedded literal NVIDIA Integrate API keys (`vapi-…` and `nvapi-…`) directly in source.
- **Observed:** Two live API keys were committed to the repo and later shared in the Claude chat transcript, so they must be treated as compromised.
- **Expected:** Credentials must be read from the environment (`os.environ.get("NVIDIA_API_KEY")`), never embedded in source; `.env` must be gitignored and a `.env.example` provided.
- **Evidence:**
  - Baseline source at commit `2bb4f40:Backend/pages/handler/build_api.py` (pre-redaction).
  - Current source reads from `os.environ.get("NVIDIA_API_KEY")` — see `Backend/pages/handler/build_api.py:27` and `Backend/pages/handler/build_api.py:68`.
  - `.env.example` present at repo root; `.env` ignored via `.gitignore`.
- **Suspected root cause:** No secret-management convention; keys inlined during development for convenience.
- **Remediation status:**
  - [x] Source redacted to read from env var (security detour before Task 1 commit).
  - [x] `.env.example` + `.gitignore` in place.
  - [ ] **User action required:** rotate both compromised keys at the NVIDIA Integrate console (the originals are in the chat transcript and the pre-redaction commit may still exist on the filesystem/clipboard).
  - [ ] Phase 1: add a startup check that fails fast with a clear message when `NVIDIA_API_KEY` is unset.
  - [ ] Phase 1: consider pre-commit hook (e.g. `gitleaks`, `detect-secrets`) to prevent regressions.

---

### BUG-STARTUP-001 — `/styles.css` returns 404 on every page load

- **Severity:** P3 (cosmetic; real CSS loads via hashed bundle)
- **Flow:** Affects every page (hit on initial load of `/`, `/plan`, `/metric1`, `/metric2`).
- **Repro steps:**
  1. Start the server (`uvicorn Server.main:app --host 127.0.0.1 --port 8000`).
  2. Load `http://127.0.0.1:8000/` in a browser or `curl http://127.0.0.1:8000/styles.css -w "%{http_code}"`.
- **Observed:** `GET /styles.css` → `404 Not Found`. Seen in `Logs/uvicorn.stdout.log` on every page load.
- **Expected:** No 404 on static assets. Either remove the dead link or add a real `public/styles.css`.
- **Evidence:** `Frontend/public/index.html:7` has `<link rel="stylesheet" href="/styles.css" />` that survives the CRA build (see `Frontend/build/index.html`). CRA only bundles `src/styles.css` into the hashed `/static/css/main.*.css`, so the root-level `styles.css` is never emitted.
- **Suspected root cause:** Leftover `<link>` tag in `Frontend/public/index.html` from an earlier build system. Safe to delete in Phase 1.

---

<!-- Further bugs go below. One ### section per bug. Template: -->

<!--
### BUG-NNN — short title

- **Severity:** P0 | P1 | P2 | P3
- **Flow:** Flow N — name
- **Repro steps:**
  1. …
- **Observed:** …
- **Expected:** …
- **Evidence:** `screenshots/flowN-*.png`, `Logs/log.txt` excerpt
- **Suspected root cause:** `file:line`
-->

---

## UX Friction (Track B — user walkthrough)

<!-- Filled in during Task 14. Template: -->

<!--
### UX-NNN — short title

- **Severity:** P3
- **Flow:** Flow N — name
- **Friction:** …
- **Evidence:** `screenshots/…`
- **Suggested fix:** …
-->
