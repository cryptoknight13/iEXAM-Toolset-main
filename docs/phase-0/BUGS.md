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
| P1 | 3 |
| P2 | 9 |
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

### BUG-PLANNER-001 — `/api/m2-analysis` never completes; ForbidIterative `--search` parsing fails and is retried forever

- **Severity:** P1 (the entire Metric2 product flow does not produce its primary deliverable. From a single-user-local perspective this is one of the two "feature is broken" bugs alongside `BUG-LLM-001`.)
- **Flow:** Flow 4 — Metric2.
- **Repro steps:**
  1. After completing Flow 1 + Flow 2 (so `optimal_plan.txt` exists), `POST /api/save-goal-m2 {"goals":["Web Server A"]}` and `POST /api/save-heuristic-m2 {"choice":"without"}`.
  2. `curl -m 480 -X POST http://127.0.0.1:8000/api/m2-analysis`.
  3. Observe curl times out at 8 min. `ls Backend/pages/_metric2/data/pddl_options.txt` → does not exist. `tail Logs/log.txt` → `ERROR - Metric 2 analysis failed. Error: Could not interpret the argument of --search as a search algorithm.`
- **Observed:** `build_metric2_main.py` enters `Metric2_Network_No_Heuristic.run()` → `Problem.MeSearch()` → `astarSearch()` → `Problem.orig_isGoal()` per state, which calls `get_k_plan_list()` → `forbiditerative/plan_topk.sh`. ForbidIterative invokes Fast Downward with a `--search "forbid_iterative(...)"` expression that the bundled FD binary fails to parse (literal stderr: `Could not interpret the argument of --search as a search algorithm. Usage error occurred.`). On parse failure `plan_list_for_this_node` is empty (`Problem.py:163`), `optimality_flag = False`, A* moves to the next state, and the cycle repeats. The bail condition `len(self.solutions) == 5` (`Problem.py:179`) never triggers because no solutions ever accumulate, so the search runs unbounded over the network's reachable state space.
- **Expected:** Either (a) ForbidIterative successfully returns top-K plans, or (b) the failure short-circuits the analysis and surfaces a clear error to the user instead of retrying forever.
- **Evidence:**
  - `Logs/log.txt:2026-04-28 20:58:05` (and earlier dates) — `ERROR - Metric 2 analysis failed. Error: Could not interpret the argument of --search as a search algorithm.`
  - `docs/phase-0/api-traces/flow4.txt` — two consecutive `/api/m2-analysis` invocations with no body returned in 10 min and 8 min respectively.
  - On Track A, the longest-running invocation accumulated 23 min of CPU time over **18 hours** of wall time before being killed (`pkill -9 -f build_metric2_main.py`).
  - `Backend/pages/_metric2/Metric2/no_heuristic/src/Problem.py:127-181` (search loop), `:340-370` (plan_topk.sh wrapper).
  - `Backend/forbiditerative/forbiditerative/planner_call.py:63-260` — every code path passes a `--search "forbid_iterative(...)"` expression that includes parameters such as `reformulate = FORBID_MULTIPLE_PLAN_MULTISETS`, `extend_plans_with_symmetry=sym`, etc.
- **Suspected root cause:** Disagreement between the parameters the wrapper builds and the parameters the bundled FD binary supports. The bundled FD `Backend/forbiditerative/builds/release/bin/downward --help` does list a `forbid_iterative` algorithm, but the parameter set may have drifted since the wrapper was last compatible. Phase 1 needs to (a) reproduce the failure with `set -x` in `plan_topk.sh` to capture the exact command line that fails, (b) compare against the binary's `--help` output for `forbid_iterative`, and (c) either rebuild the binary from sources matching the wrapper's expectations or fix the wrapper. There is also a possibility that this is shell-quoting drift (`os.system` in `Problem.py:358` runs the command through `/bin/sh -c`, which can mangle parens in the `--search` argument when MeSearch builds it internally).
- **Phase 1 fix:** First reproduce the exact failing argv. If it's a parameter mismatch, patch `planner_call.py` to use the supported subset. If it's quoting, switch from `os.system` to `subprocess.run([list, of, args])`. Then add a `subprocess.run(..., timeout=N)` cap on `/api/m2-analysis` (`BUG-API-002`) so a future regression cannot run for 18 hours.

---

### BUG-API-002 — `/api/m2-analysis` and other long-running routes have no subprocess timeout

- **Severity:** P2 (no data corruption, but a hung subprocess holds a server worker, blocks Metric2, and silently consumes CPU. Effectively a denial-of-service-on-self when paired with `BUG-PLANNER-001`.)
- **Flow:** Flow 4 — Metric2 (`/api/m2-analysis`). Same pattern in Flow 2 (`/api/build-optimal-plan`, `/api/build-topk-plan`) and Flow 3 (`/api/m1-analysis`, `/api/continue-m1-analysis`).
- **Repro steps:**
  1. Trigger `/api/m2-analysis` with inputs that exercise `BUG-PLANNER-001`.
  2. After the curl client times out, `ps -ef | grep build_metric2_main` — the script is still running.
  3. Observe the build_metric2_main process accumulates CPU time indefinitely; on Track A the process ran for 18 hours.
- **Observed:** `Server/main.py:677-697` calls `subprocess.run(cmd, capture_output=True, text=True, cwd=..., check=True)` with no `timeout=` argument. When the FastAPI worker returns a 500 (or even when the upstream HTTP client disconnects), `subprocess.run` does not propagate that — the child subprocess keeps running. The same call style appears in at least these other routes:
  - `/api/build-optimal-plan` (`Server/main.py:266-276`)
  - `/api/build-topk-plan` (`Server/main.py:289-330`)
  - `/api/m1-analysis` (`Server/main.py:484-516`)
  - `/api/continue-m1-analysis` (`Server/main.py:543-580`)
  - `/api/save-goal-m2` (`Server/main.py:632-654`)
  - `/api/m2-analysis` (`Server/main.py:677-725`)
  - `/api/continue-m2-analysis` (`Server/main.py:751-788`)
- **Expected:** Long-running subprocesses must have a wall-time cap consistent with the v2 SLOs. If the subprocess exceeds the cap, kill it cleanly and return a 504 (or a `TIMEOUT` error code in the v2 envelope).
- **Evidence:**
  - `docs/phase-0/api-traces/flow4.txt` — two `m2-analysis` invocations exceed 8 min with no progress.
  - `ps` snapshots showing `build_metric2_main.py` PID 67542 with `ETIME=18:10:45` (≈18 h) and `TIME=23:00.25` (CPU minutes).
- **Suspected root cause:** Pattern was copied across all subprocess routes; nobody set a cap because every endpoint "usually returned in time".
- **Phase 1 fix:** Centralise the subprocess wrapper (e.g. a `run_planner(cmd, *, timeout)` helper) and require an explicit timeout per call site, defaulting to a sane wall cap (Phase 1 plan: 120 s for fast endpoints, 600 s for planner endpoints). On `TimeoutExpired`, log the killed PID and return the v2 `TIMEOUT` error envelope.

---

### BUG-CODE-004 — `_metric2/build_metric2_main.py` ignores the user's saved goal and always uses `admin_for_m2.pddl`

- **Severity:** P2 (the `/api/save-goal-m2` flow is dead code; whatever the user clicks in `InitialGoalSelection.js`, Metric2 always plans for the same hardcoded admin-server initial goal. Combined with `BUG-PLANNER-001` it never reaches a user-visible state today, but as soon as that's fixed, this is the next user-visible bug.)
- **Flow:** Flow 4 — Metric2.
- **Repro steps:**
  1. `POST /api/save-goal-m2 {"goals":["Web Server A"]}` (or any other goal subset).
  2. `cat Backend/pages/_metric2/data/goal.txt` → `Web Server A` (saved).
  3. `cat Backend/pages/_metric2/data/goal-pddl.txt` → PDDL goal block matching Web Server A (generated by `generate_goal_pddl.py`).
  4. `grep -n "selected_goal" Backend/pages/_metric2/build_metric2_main.py` → line 254: `selected_goal = 'admin_for_m2.pddl'`. The variable is later used to pick the per-goal PDDL initial-state file from `metric2_domain/initial_goals/`, completely ignoring the contents of `data/goal.txt` and `data/goal-pddl.txt`.
- **Observed:** Three different on-disk files describe the goal (the user-saved one, the generated PDDL fragment, and a hardcoded constant). Only the third is read by the analysis pipeline; the other two are written by `/api/save-goal-m2` for nothing.
- **Expected:** `build_metric2_main.py` should read `data/goal.txt` (or `data/goal-pddl.txt`) and pick the corresponding initial-goal PDDL file. The mapping table that exists in commented-out form at `build_metric2_main.py:162-189` (`goal_selection_mapping_M2`) is a strong hint of the original intent.
- **Evidence:**
  - `Backend/pages/_metric2/build_metric2_main.py:254` — hardcoded constant.
  - `Backend/pages/_metric2/build_metric2_main.py:162-189` — commented-out goal-selection function showing the original intended mapping (`web_for_m2.pddl`, `admin_for_m2.pddl`, `dns_for_m2.pddl`, `ftp_for_m2.pddl`, `mail_for_m2.pddl`, `sql_for_m2.pddl`).
  - `Server/main.py:629-654` — full `/api/save-goal-m2` chain (save → `generate_goal_pddl.py` → `build_metric2_domain_problem.py` → `build_metric2_files.py`); none of these touch the constant in `build_metric2_main.py`.
- **Suspected root cause:** Hardcode left in during development to reduce iteration time, never wired back to the real selection. Phase 1 fix: restore the mapping function, drive it from `data/goal.txt`, and fail fast with a clear error if the goal is not in the supported set.

### BUG-API-003 — `/api/save-goal` silently coerces missing/None goal to the literal string `"None"` and propagates a CalledProcessError traceback

- **Severity:** P2 (cascade-amplifier; surfaced during Flow 2 R2 by sending the M2 schema to the Plan endpoint, but the same crash will hit any malformed client request, e.g., a typo in goal name).
- **Flow:** Flow 2 — Plan.
- **Repro steps:**
  1. `POST /api/save-goal -H 'Content-Type: application/json' -d '{"goals":["Web Server A"]}'` (note plural `goals`, the M2 schema).
  2. Observe HTTP 500 with body containing `goal.txt` written, then a Python traceback citing `modify_goal.py`.
  3. `cat Backend/pages/data/goal.txt` → `None` (the literal four-character string).
  4. Subsequent `POST /api/build-optimal-plan` then 500s with another traceback because `newNetProblem.pddl` was never created.
- **Observed:** Three separate failures cascading from one missing schema validation:
  (a) `body.get("goal")` returns `None`, which `Path.write_text(str(...))` happily writes as `"None"`;
  (b) the chained subprocess (`modify_goal.py`) raises `ValueError("Goal 'None' not found in NetProblem.pddl")`;
  (c) `Server/main.py` `subprocess.run(..., check=True)` lets the `CalledProcessError` re-raise into a 500 with the full stderr (absolute paths, function names, internal layout) dumped into the JSON `detail` field — same info-disclosure pattern as `BUG-API-001`.
- **Expected:** Validate request shape with a Pydantic model (`{ "goal": str }`), reject unknown/missing fields with a 422, and never leak subprocess stderr into the response body.
- **Evidence:**
  - `Server/main.py:194-210` — `save_goal` handler does `body.get("goal")` with no schema and no None-guard.
  - `Backend/pages/_build_plan/modify_goal.py:78-94` — raises `ValueError` when goal not found in PDDL; that exception bubbles up via `subprocess.run(check=True)`.
  - `docs/phase-0/api-traces/rerun.txt` — Flow 2 R2 trace showing the 500 cascade with the wrong-schema payload, and the immediately-following Flow 2 R2b run showing all-200s when the correct singular `{"goal": "Web Server A"}` payload is used.
- **Suspected root cause:** Endpoint takes raw `Request` and uses `body.get(...)` everywhere instead of a Pydantic model. Phase 1 fix: introduce `class SaveGoalIn(BaseModel): goal: str` (and analogously `SaveGoalM2In`) and unify the schema across `save-goal` (singular) and `save-goal-m2` (plural array).

---

### BUG-API-004 — `/api/save-option` and `/api/save-option-m2` return HTTP 200 with `{"error": "missing raw_option"}` on bad input

- **Severity:** P2 (200-with-error anti-pattern; clients that branch on HTTP status — like `fetch().ok` — will treat the failure as success and continue downstream calls against unsaved selection state).
- **Flow:** Flow 3 — Metric1, Flow 4 — Metric2.
- **Repro steps:**
  1. `POST /api/save-option -H 'Content-Type: application/json' -d '{"option": 1}'` (using a 1-based index, which is what a naive client would send given the option list returned by `/api/options-m1`).
  2. Observe HTTP 200 + body `{"error": "missing raw_option"}`. No selection was saved.
  3. `POST /api/continue-m1-analysis` → returns success but downstream `m1-results` shows `No explanation generated.` because the LLM call ran with stale/empty `user_selected_option.txt`.
- **Observed:** Two related issues at the same handler:
  (a) Wrong HTTP status — error responses are 200; only the body distinguishes success from failure.
  (b) Schema is not what the option list suggests: clients see options labeled `Option 1: …`, `Option 2: …` and intuit they should send the index, but the handler expects the raw PDDL set string (e.g., `{'has-initial-state-has-n1-function-1-dot-1 http-dot-system'}`) under key `raw_option`. There is no validation that `raw_option` is one of the values returned by `/api/options-m1`; an arbitrary string is written verbatim.
- **Expected:** Reject bad input with 422 (or 400) and a Pydantic model. Either accept the 1-based index (preferred — clients already see indices) and resolve to `raw_option` server-side, or accept the raw string but validate it is a member of the current option list. Never return 200 on error.
- **Evidence:**
  - `Server/main.py:531-540` — `save_option` (Metric1).
  - `Server/main.py:738-748` — `save_option` (Metric2; note: same Python function name redefined, second decorator overwrites the symbol — code smell flagged in `CLEANUP.md`).
  - `docs/phase-0/api-traces/rerun.txt` — Flow 3 R2 trace showing `{"error":"missing raw_option"}` with HTTP 200.
- **Suspected root cause:** Quick `Request`-body access during prototyping plus an inconsistent error convention. Phase 1 fix: replace with `class SaveOptionIn(BaseModel): option_index: int` and look up the raw option from disk server-side; raise `HTTPException(422, …)` on out-of-range indices.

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
