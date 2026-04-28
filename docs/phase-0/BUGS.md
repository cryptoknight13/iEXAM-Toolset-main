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
| P1 | 2 |
| P2 | 4 |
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

### BUG-CODE-002 — `_start_i_EXAM` directory-name case mismatch breaks Linux

- **Severity:** P1 (silent fail on case-sensitive filesystems — the typical Linux production target)
- **Flow:** Flow 1 — Start (PDDL generation step). Cascades into Flows 2/3/4 because they all consume the PDDL produced here.
- **Repro steps:**
  1. Deploy on a case-sensitive filesystem (Linux ext4/xfs, Docker container with `--platform=linux/amd64` on Linux host, or macOS APFS configured case-sensitive).
  2. Trigger `POST /api/generate-pddl`.
  3. Observe the subprocess fails because `Backend/pages/_start_i_EXAM/` does not exist.
- **Observed:** `subprocess.run(...)` returns non-zero. The route surfaces the error via `HTTPException(500)`.
- **Expected:** Server should resolve the path correctly on every supported platform.
- **Evidence:**
  - `Server/main.py:133`: `_START_I_EXAM_DIR = PAGES_DIR / "_start_i_EXAM"` (uppercase EXAM).
  - On disk: `Backend/pages/_start_i_Exam/` (mixed case) — confirmed via `ls -la Backend/pages/`.
  - macOS APFS is case-insensitive by default, hiding the bug locally.
- **Suspected root cause:** The directory was created or renamed without updating the constant in `Server/main.py`. Best fix in Phase 1: rename the directory to a stable lowercase name (e.g. `_start_iexam`) and update the constant; commit on a case-sensitive checkout to ensure git records the rename.

---

### BUG-CODE-003 — `_metric2/build_metric2_main.py` invokes a non-existent `clean-result.py`

- **Severity:** P2 (silent failure, hidden by `capture_output=True` and an unchecked return code; user sees no error but the result-cleanup step is a no-op for Metric2)
- **Flow:** Flow 4 — Metric2.
- **Repro steps:**
  1. Run a Metric2 analysis to completion via the UI.
  2. Inspect `Backend/pages/_metric2/`: there is no `clean-result.py`.
  3. Inspect `_metric2/build_metric2_main.py:158-160`.
- **Observed:** The script runs `subprocess.run(['python3', '<base_dir>/clean-result.py'], capture_output=True, text=True)` where `base_dir` is `_metric2/` and there is no such file. `subprocess.run` returns `returncode=2`; the return value is discarded. No log message indicates the cleanup step was skipped.
- **Expected:** Either ship a `_metric2/clean-result.py` mirror, or remove the call, or share `_metric1/clean-result.py` from a common location. Whichever path is chosen, the return code must be checked.
- **Evidence:**
  - `Backend/pages/_metric2/build_metric2_main.py:158-160`.
  - `ls Backend/pages/_metric2/clean-result.py` → file not found.
  - `_metric1/build_metric1_main.py:317-319` has the same pattern but in `_metric1/` where `clean-result.py` does exist.
- **Suspected root cause:** Copy-paste from `build_metric1_main.py` without copying the cleanup script.

---

### BUG-CODE-001 — `/api/continue-m2-analysis` handler is misnamed `continue_m1_analysis`

- **Severity:** P2 (route still works because FastAPI captures the function before the next definition shadows the symbol; risk is on debugging, lint, and maintainability — a future refactor that imports `continue_m1_analysis` from `Server.main` will get the m2 implementation)
- **Flow:** Flow 4 — Metric2 (analysis continuation step)
- **Repro steps:**
  1. Open `Server/main.py`.
  2. Inspect lines 543–550 (`/api/continue-m1-analysis` route, handler `continue_m1_analysis`).
  3. Inspect lines 751–760 (`/api/continue-m2-analysis` route — handler is also named `continue_m1_analysis` and is a separate definition that calls the m2 pipeline).
- **Observed:** Two separate functions share the name `continue_m1_analysis`. Python keeps only the second binding for the symbol; FastAPI keeps both routes wired correctly because each `@app.post(...)` decorator runs at definition time.
- **Expected:** The second handler should be `continue_m2_analysis`.
- **Evidence:** `Server/main.py:544` and `Server/main.py:752` (rename target). Five other handler-name reuses follow the same copy-paste pattern (see `docs/phase-0/CLEANUP.md` "Duplicate handler-name groups").
- **Suspected root cause:** `/api/save-goal-m2` block at `Server/main.py:611` was duplicated from the m1 block and the inner handler names were not updated — same template applies to `get_options`, `save_option`, `save_heuristic_choice`, and most visibly here.

---

### BUG-LLM-001 — Streaming chunk handler crashes on empty `choices`, silently returns no explanation

- **Severity:** P1 (major feature silently producing wrong output. The LLM-generated plan and option explanations are the product's primary value-add — without them, the user is shown either a raw S-expression PDDL plan or a `null` field. The planner output itself is fine.)
- **Flow:** Flow 2 (`/api/build-optimal-plan` and `/api/build-topk-plan`), Flow 3 (`/api/m1-analysis`), Flow 4 (`/api/m2-analysis`). Anywhere `process_explanation_file` or `process_options_file` from `Backend/pages/handler/build_api.py` is called.
- **Repro steps:**
  1. With a valid `NVIDIA_API_KEY` and `Backend/pages/data/goal.txt = "Web Server A"`:
     ```
     rm -f Backend/pages/_build_plan/results/explanation_for_plan.txt
     curl -s -X POST http://127.0.0.1:8000/api/build-optimal-plan
     ```
  2. Wait ~30-90 s. Endpoint returns `{"success":true}`.
  3. `head -3 Backend/pages/_build_plan/results/explanation_for_plan.txt` → observe it contains the raw PDDL plan and the system prompt template, not an LLM explanation.
  4. Equivalent direct LLM repro (no server needed):
     ```python
     for chunk in completion:
         if chunk.choices[0].delta.content is not None:
             ...
     ```
     raises `IndexError: list index out of range` on the final usage-only chunk.
- **Observed:** `IndexError` is caught by the bare `except Exception as e:` in `build_api.py:51`, the function `print`s an error and falls through to an implicit `return None`. `build_explanation_for_plan.py:38` does `if explanation:` — `None` is falsy, so the file is left as the prompt template that step 1 wrote to disk. The `WARNING: Failed to generate an explanation` line lands in `Logs/log.txt:WARNING` (line `2026-04-28 02:11:39,666` in the local copy) but the HTTP response is still `200 {"success":true}`, so neither the user nor the frontend ever knows.
- **Expected:** Streaming loop must guard `chunk.choices` for empty lists (NVIDIA's OpenAI-compatible API emits a final chunk with empty `choices` carrying the `usage` field). The fix is one line:
  ```python
  for chunk in completion:
      if not chunk.choices:
          continue
      delta_content = chunk.choices[0].delta.content
      if delta_content:
          response_text += delta_content
  ```
- **Evidence:**
  - `Backend/pages/handler/build_api.py:32-49` (`process_explanation_file`) and `:74-90` (`process_options_file`) — both have the same broken pattern.
  - Diagnostic run on 2026-04-28 with `max_tokens=65536`: 89 chunks, `content_chars=972`, `reasoning_chars=2508`, `last_finish_reason=stop`. Production code path raised `IndexError`.
  - `docs/phase-0/api-traces/flow2.txt` — the live `/api/build-topk-plan` returns `{"plans":[null,null]}`.
  - `Logs/log.txt` — repeated `WARNING - Failed to generate an explanation for the plan.` lines on every Plan run.
- **Suspected root cause:** Code copy/pasted from a non-streaming OpenAI snippet without adapting for the streaming control-flow corner cases. The `except Exception:` block is broad enough to mask the resulting `IndexError`, hiding the bug behind a "successful" 200 response.
- **Phase 1 fix:** apply the patch above to both `process_explanation_file` and `process_options_file`. Also: log a real error (with `logging.error`) instead of `print`, and have the caller surface the failure as a 502 to the frontend so the user sees "explanation unavailable" instead of the prompt template.

---

### BUG-API-001 — `/api/generate-pddl` leaks Python tracebacks with absolute server paths on error

- **Severity:** P2 (information disclosure + poor UX. Not a P1 because the deployment target is single-user local desktop; on a hardened multi-user deployment this would jump to P1.)
- **Flow:** Flow 1 — Start (PDDL generation). Same pattern likely affects every `subprocess.run(..., check=True)` route that re-raises `e.stderr`.
- **Repro steps:**
  1. From a clean state (no `Backend/pages/data/node-data.json`), `curl -s -X POST http://127.0.0.1:8000/api/generate-pddl`.
  2. Observe the 500 response.
- **Observed:** Response body is a JSON object with a single `detail` field containing a full Python traceback, including the file `/Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset/Backend/pages/_start_i_EXAM/generate_pddl_from_json.py` line 19 and the absolute path of the missing data file. The traceback exposes:
  - The deployer's home directory and project location on disk
  - Python interpreter implementation details
  - The internal directory layout (`_start_i_EXAM`, `data/`)
- **Expected:** A short, human-readable error envelope: `{"error":{"code":"PDDL_INPUT_MISSING","message":"Upload network data files first."}}` with HTTP 400 (or 409 if you prefer "wrong state"). The full traceback should land in `Logs/log.txt` only.
- **Evidence:**
  - `Server/main.py:147`: `raise HTTPException(status_code=500, detail=e.stderr)`.
  - Captured response in `docs/phase-0/api-traces/flow1.txt`.
- **Suspected root cause:** Easy debugging shortcut during early development. Other 500 paths in `Server/main.py` follow the same pattern (e.g. `:299`, `:325`, `:478`, `:497`, `:574`, `:635`, `:683`) and likely have the same leak.
- **Phase 1 fix:** Centralize subprocess-error handling: catch `CalledProcessError`, log the full stderr to `Logs/log.txt`, and return a sanitized error code + message. Tie into the v2 error envelope shape.

---

### BUG-CONFIG-001 — `dockerignore` is missing the leading dot, so Docker is not reading it

- **Severity:** P2 (latent secret-exposure: with the file currently inactive, every `docker build` includes the local `.env` (with the live NVIDIA key) and `.iEXAM/` virtualenv in the build context. Today the Dockerfile only copies `Frontend/`, `Backend/`, and `Server/` explicitly, so the secret does not land in an image layer — but a future `COPY . .` or `ADD .` would leak it instantly. Build is also much slower than it needs to be.)
- **Flow:** N/A — repository-wide, only triggers when someone runs `docker build` or `docker-compose up --build`.
- **Repro steps:**
  1. `ls -la dockerignore .dockerignore` — observe `dockerignore` (193 bytes) exists but `.dockerignore` does not.
  2. `docker build -t iexam .` — observe Docker reports "Sending build context to Docker daemon" with a size that includes `.iEXAM/` (≈ 200+ MB) and `node_modules/` if present.
- **Observed:** Docker silently uses an empty ignore set; `dockerignore` (without the dot) is itself just an ordinary file copied into the build context.
- **Expected:** `.dockerignore` (with the dot) excludes `.env`, `.iEXAM/`, `node_modules/`, `Logs/`, `.git/`, etc.
- **Evidence:**
  - `ls -la dockerignore .dockerignore` confirms the typo.
  - File contents are correct (`**/.venv`, `**/node_modules`, `**/build`, `.git`, `Logs`, `.env`, …) — only the filename is wrong.
- **Suspected root cause:** Likely created with `touch dockerignore` (omitting the leading dot) and never tested with a real Docker build. Phase 1 fix is a one-line rename.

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
