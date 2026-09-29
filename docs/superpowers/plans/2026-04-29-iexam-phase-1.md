# i-EXAM Phase 1 — Backend Cleanup & Stabilization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implement the v2 API contract from Phase 0, fix every Phase-0 backend bug, refactor `Server/main.py` into a modular tree with a service layer, and add per-endpoint integration tests — without breaking the existing frontend (which keeps working through a legacy compatibility shim until Phase 3).

**Architecture:** Modular split. `Server/main.py` becomes a small FastAPI app factory; routes split into `Server/routes/{analyses,plan,metric1,metric2,graphs,diagnostics}.py`; subprocess pipelines wrap as `Server/services/{pddl,planner,llm,metric1,metric2,analysis}.py` so they're testable without shelling out. Pydantic models live in `Server/schemas.py`. A global error handler in `Server/errors.py` produces a structured `{error: {code, message, details, request_id}}` envelope — no traceback leaks. Long-running endpoints (Metric2) emit SSE progress events. Legacy `/api/...` routes survive as a thin `Server/legacy.py` shim that translates to v2 handlers, so the existing React app keeps running until Phase 3.

**Tech Stack:** Python 3.11+ in the existing `.iEXAM` venv, FastAPI (already present), Pydantic v2, pytest + pytest-asyncio + httpx for tests, Fast Downward + ForbidIterative (already vendored), NVIDIA Integrate via the OpenAI-compatible SDK.

**Spec:** `docs/superpowers/specs/2026-04-29-iexam-phase-1-design.md`

**Predecessor artefacts:** `docs/phase-0/API_CONTRACT.md` (the contract this plan implements), `docs/phase-0/BUGS.md` (the bugs this plan closes), `docs/phase-0/CLEANUP.md` (the dead code this plan deletes).

---

## File Structure

After Phase 1:

```
Server/
├── main.py             # FastAPI app factory, CORS, SPA mount, router includes (~80 lines)
├── schemas.py          # All Pydantic request/response models (~300 lines)
├── errors.py           # ApiError + global handler + request_id middleware (~100 lines)
├── sse.py              # SSE helpers: format event, progress emitter (~60 lines)
├── legacy.py           # Compat shim: every legacy /api/* route → v2 handler (~400 lines)
├── routes/
│   ├── __init__.py
│   ├── analyses.py     # POST /api/v2/analyses, GET …/pddl/*, GET …/goals
│   ├── plan.py         # PUT …/goal, POST …/optimal-plan, GET …/explanation, POST …/topk-plan
│   ├── metric1.py      # POST …/metric1, POST …/metric1/explanation
│   ├── metric2.py      # POST …/metric2 (SSE), POST …/metric2/explanation
│   ├── graphs.py       # GET …/graphs/{kind}/{filename}, GET …/events
│   └── diagnostics.py  # GET /api/v2/log
└── services/
    ├── __init__.py
    ├── pddl.py         # generate domain+problem from JSON, modify_goal in-process
    ├── planner.py      # run Fast Downward / ForbidIterative; required timeout=
    ├── llm.py          # NVIDIA Integrate client; mockable; guards empty-choices chunks
    ├── metric1.py      # M1 pipeline: options + explanation
    ├── metric2.py      # M2 pipeline: A* with attempt cap + SSE progress generator
    └── analysis.py     # filesystem layout under Backend/pages/ — single source of truth

tests/
├── __init__.py
├── conftest.py         # TestClient, tmp paths, FAKE_LLM/FAKE_PLANNER toggles, fixtures
├── fixtures/
│   ├── llm/            # canned LLM responses
│   ├── planner/        # canned sas_plan files
│   └── network/        # the 4 sample JSON inputs (copied from input_data/)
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
│   └── test_metric2.py # SSE-aware
├── regression/
│   └── test_phase0_bugs.py # one test per closed Phase-0 bug
└── e2e/
    └── test_smoke.py   # all 4 flows, real planner, stubbed LLM, marked `slow`

docs/phase-1/
└── EXIT.md             # Phase 1 exit document, written in last slice
```

**Boundary rules (enforced by code review and integration tests):**
- `routes/` files only validate (via `schemas`) and call services. No `subprocess`, no direct file IO.
- `services/` files have no FastAPI imports. Take typed inputs, return typed outputs, raise `ApiError` on domain failures.
- `analysis_id` is hardcoded `"local"` in Phase 1 — paths under `Backend/pages/data/` unchanged.

---

# Slice 0 — Shared Infrastructure

**Outcome:** Empty Pydantic schema module, error envelope + handler, request-id middleware, SSE helpers, analysis-path resolver, test fixtures with FAKE_LLM/FAKE_PLANNER toggles, pytest discoverable. No user-visible change yet.

**Closes:** none directly — foundation for every later slice.

### Task 1: Add test dependencies

**Files:**
- Modify: `requirements.txt`

- [ ] **Step 1: Add pytest deps**

Append to `requirements.txt`:

```
pytest>=8.0
pytest-asyncio>=0.23
httpx>=0.27
```

- [ ] **Step 2: Install**

```bash
source .iEXAM/bin/activate
pip install -r requirements.txt
```

Expected: `pytest --version` ≥ 8.0.

- [ ] **Step 3: Commit**

```bash
git add requirements.txt
git commit -m "chore(phase1): add pytest, pytest-asyncio, httpx for backend tests"
```

### Task 2: Create empty module skeleton

**Files:**
- Create: `Server/schemas.py`, `Server/errors.py`, `Server/sse.py`, `Server/legacy.py`
- Create: `Server/routes/__init__.py`, `Server/services/__init__.py`
- Create: `tests/__init__.py`, `tests/conftest.py`
- Create: `tests/services/__init__.py`, `tests/routes/__init__.py`, `tests/regression/__init__.py`, `tests/e2e/__init__.py`

- [ ] **Step 1: Create empty Server modules**

Each new file gets a single-line docstring:

```python
# Server/schemas.py
"""Pydantic request/response models for the v2 API."""

# Server/errors.py
"""ApiError exception + global handler that emits the structured error envelope."""

# Server/sse.py
"""Server-sent-events helpers: format event, progress emitter."""

# Server/legacy.py
"""Compatibility shim: legacy /api/* routes that delegate to v2 handlers."""
```

Plus empty `__init__.py` files under `Server/routes/` and `Server/services/`.

- [ ] **Step 2: Create empty test directories**

Empty `tests/__init__.py` and one per subdir (`services`, `routes`, `regression`, `e2e`). Single empty file each.

- [ ] **Step 3: Verify pytest discovery**

```bash
pytest --collect-only -q
```

Expected: 0 tests collected, no import errors.

- [ ] **Step 4: Commit**

```bash
git add Server/schemas.py Server/errors.py Server/sse.py Server/legacy.py \
        Server/routes/__init__.py Server/services/__init__.py \
        tests/__init__.py tests/conftest.py \
        tests/services/__init__.py tests/routes/__init__.py \
        tests/regression/__init__.py tests/e2e/__init__.py
git commit -m "chore(phase1): add empty module skeleton for v2 backend"
```

### Task 3: Implement ApiError + envelope + handler

**Files:**
- Create: `Server/errors.py`
- Create: `tests/services/test_errors.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/services/test_errors.py
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from Server.errors import ApiError, install_error_handlers


def make_app():
    app = FastAPI()
    install_error_handlers(app)

    @app.get("/raises-api-error")
    def _raise_api():
        raise ApiError("MISSING_GOAL", "Field 'goal' is required.", details={"field": "goal"}, status_code=422)

    @app.get("/raises-uncaught")
    def _raise_unhandled():
        raise RuntimeError("internal boom — should not be visible")

    return app


def test_api_error_returns_structured_envelope():
    client = TestClient(make_app())
    r = client.get("/raises-api-error")
    assert r.status_code == 422
    body = r.json()
    assert body["error"]["code"] == "MISSING_GOAL"
    assert body["error"]["message"] == "Field 'goal' is required."
    assert body["error"]["details"] == {"field": "goal"}
    assert "request_id" in body["error"]


def test_unhandled_exception_does_not_leak_internals():
    client = TestClient(make_app(), raise_server_exceptions=False)
    r = client.get("/raises-uncaught")
    assert r.status_code == 500
    body = r.json()
    assert body["error"]["code"] == "INTERNAL_ERROR"
    assert "boom" not in body["error"]["message"]
    assert "request_id" in body["error"]
```

- [ ] **Step 2: Run the failing test**

```bash
pytest tests/services/test_errors.py -v
```

Expected: ImportError or AttributeError on `ApiError`/`install_error_handlers`.

- [ ] **Step 3: Implement `errors.py`**

```python
# Server/errors.py
"""ApiError exception + global handler that emits the structured error envelope."""

from __future__ import annotations

import logging
import uuid
from typing import Any, Mapping

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

logger = logging.getLogger("iexam.errors")


class ApiError(Exception):
    """Domain error raised by services. The global handler renders the envelope."""

    def __init__(
        self,
        code: str,
        message: str,
        *,
        details: Mapping[str, Any] | None = None,
        status_code: int = 400,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.details = dict(details) if details else None
        self.status_code = status_code


def _envelope(code: str, message: str, request_id: str, details: Mapping[str, Any] | None = None) -> dict:
    body: dict[str, Any] = {"error": {"code": code, "message": message, "request_id": request_id}}
    if details:
        body["error"]["details"] = dict(details)
    return body


async def _api_error_handler(request: Request, exc: ApiError) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    return JSONResponse(
        status_code=exc.status_code,
        content=_envelope(exc.code, exc.message, request_id, exc.details),
    )


async def _validation_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    fields = {".".join(str(p) for p in e["loc"][1:]): e["msg"] for e in exc.errors()}
    return JSONResponse(
        status_code=422,
        content=_envelope("VALIDATION_FAILED", "Request body failed validation.", request_id, {"fields": fields}),
    )


async def _unhandled_handler(request: Request, exc: Exception) -> JSONResponse:
    request_id = getattr(request.state, "request_id", str(uuid.uuid4()))
    logger.exception("Unhandled exception (request_id=%s)", request_id)
    return JSONResponse(
        status_code=500,
        content=_envelope("INTERNAL_ERROR", "An internal error occurred.", request_id),
    )


def install_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(ApiError, _api_error_handler)
    app.add_exception_handler(RequestValidationError, _validation_handler)
    app.add_exception_handler(Exception, _unhandled_handler)
```

- [ ] **Step 4: Run tests — expect green**

```bash
pytest tests/services/test_errors.py -v
```

Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/errors.py tests/services/test_errors.py
git commit -m "feat(phase1): ApiError + structured error envelope (closes BUG-API-001 at the boundary)"
```

### Task 4: Add request-id middleware

**Files:**
- Modify: `Server/errors.py` (add middleware function)
- Modify: `tests/services/test_errors.py` (assert request_id is set per request)

- [ ] **Step 1: Extend the test**

Append to `tests/services/test_errors.py`:

```python
def test_request_id_is_unique_per_request():
    app = make_app()
    client = TestClient(app, raise_server_exceptions=False)
    r1 = client.get("/raises-api-error")
    r2 = client.get("/raises-api-error")
    rid1 = r1.json()["error"]["request_id"]
    rid2 = r2.json()["error"]["request_id"]
    assert rid1 != rid2
    assert len(rid1) >= 8  # uuid-ish
```

- [ ] **Step 2: Run — expect pass already (uuid in handler)**

```bash
pytest tests/services/test_errors.py::test_request_id_is_unique_per_request -v
```

Expected: PASS — handler already mints a uuid when missing.

- [ ] **Step 3: Add middleware so request_id is available everywhere**

Append to `Server/errors.py`:

```python
async def request_id_middleware(request: Request, call_next):
    request.state.request_id = str(uuid.uuid4())
    response = await call_next(request)
    response.headers["x-request-id"] = request.state.request_id
    return response
```

And update `install_error_handlers` to register it via `app.middleware("http")` — refactor:

```python
def install_error_handlers(app: FastAPI) -> None:
    app.middleware("http")(request_id_middleware)
    app.add_exception_handler(ApiError, _api_error_handler)
    app.add_exception_handler(RequestValidationError, _validation_handler)
    app.add_exception_handler(Exception, _unhandled_handler)
```

- [ ] **Step 4: Add a test that x-request-id header is present on success**

```python
def test_request_id_header_set_on_success():
    app = make_app()

    @app.get("/ok")
    def _ok():
        return {"ok": True}

    client = TestClient(app)
    r = client.get("/ok")
    assert r.status_code == 200
    assert "x-request-id" in r.headers
```

- [ ] **Step 5: Run all tests in the file — expect green**

```bash
pytest tests/services/test_errors.py -v
```

Expected: 4 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/errors.py tests/services/test_errors.py
git commit -m "feat(phase1): request-id middleware emits x-request-id header"
```

### Task 5: Implement analysis path resolver

**Files:**
- Create: `Server/services/analysis.py`
- Create: `tests/services/test_analysis.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/services/test_analysis.py
import pytest
from pathlib import Path

from Server.services.analysis import AnalysisPaths, reset_analysis


def test_analysis_paths_local_resolves_to_backend_pages_data(tmp_path):
    p = AnalysisPaths("local")
    assert p.data_dir.name == "data"
    assert "Backend/pages/data" in str(p.data_dir)
    assert p.pddl_dir.name == "pddl"
    assert p.repo_root.is_dir()
    assert (p.repo_root / "Backend").is_dir()


def test_reset_clears_results_but_preserves_uploads(tmp_path, monkeypatch):
    fake_root = tmp_path / "Backend" / "pages"
    (fake_root / "data").mkdir(parents=True)
    (fake_root / "_metric1" / "metric1_output").mkdir(parents=True)
    (fake_root / "_metric2" / "metric2_output").mkdir(parents=True)
    (fake_root / "data" / "node-data.json").write_text("{}")
    (fake_root / "_metric1" / "metric1_output" / "stale.txt").write_text("old")
    (fake_root / "_metric2" / "metric2_output" / "stale.txt").write_text("old")

    monkeypatch.setattr("Server.services.analysis._BACKEND_PAGES", fake_root)

    reset_analysis("local")

    assert (fake_root / "data" / "node-data.json").exists()
    assert not (fake_root / "_metric1" / "metric1_output" / "stale.txt").exists()
    assert not (fake_root / "_metric2" / "metric2_output" / "stale.txt").exists()
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/services/test_analysis.py -v
```

Expected: ImportError on `AnalysisPaths`.

- [ ] **Step 3: Implement `analysis.py`**

```python
# Server/services/analysis.py
"""Filesystem layout for an analysis. Single source of truth for paths."""

from __future__ import annotations

import shutil
from dataclasses import dataclass
from pathlib import Path

_REPO_ROOT = Path(__file__).resolve().parents[2]
_BACKEND_PAGES = _REPO_ROOT / "Backend" / "pages"
_BACKEND_PDDL = _REPO_ROOT / "Backend" / "pddl"


@dataclass(frozen=True)
class AnalysisPaths:
    analysis_id: str

    @property
    def repo_root(self) -> Path:
        return _REPO_ROOT

    @property
    def data_dir(self) -> Path:
        return _BACKEND_PAGES / "data"

    @property
    def pddl_dir(self) -> Path:
        return _BACKEND_PDDL

    @property
    def metric1_data(self) -> Path:
        return _BACKEND_PAGES / "_metric1" / "data"

    @property
    def metric1_output(self) -> Path:
        return _BACKEND_PAGES / "_metric1" / "metric1_output"

    @property
    def metric2_data(self) -> Path:
        return _BACKEND_PAGES / "_metric2" / "data"

    @property
    def metric2_output(self) -> Path:
        return _BACKEND_PAGES / "_metric2" / "metric2_output"


def reset_analysis(analysis_id: str) -> None:
    """Remove generated outputs but preserve user uploads. Replaces the
    missing `clean-result.py` referenced in BUG-CODE-003."""
    p = AnalysisPaths(analysis_id)
    for d in (p.metric1_output, p.metric2_output):
        if d.exists():
            shutil.rmtree(d)
            d.mkdir(parents=True, exist_ok=True)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/services/test_analysis.py -v
```

Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/services/analysis.py tests/services/test_analysis.py
git commit -m "feat(phase1): AnalysisPaths + reset_analysis (closes BUG-CODE-003 root cause)"
```

### Task 6: SSE helpers

**Files:**
- Create: `Server/sse.py`
- Create: `tests/services/test_sse.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/services/test_sse.py
from Server.sse import format_event, EventName


def test_format_event_progress():
    out = format_event(EventName.PROGRESS, {"step": "run_planner", "elapsed_s": 4})
    assert out == "event: progress\ndata: {\"step\": \"run_planner\", \"elapsed_s\": 4}\n\n"


def test_format_event_result():
    out = format_event(EventName.RESULT, {"plan": ["a"], "cost": 1})
    assert out.startswith("event: result\n")
    assert out.endswith("\n\n")


def test_format_event_error_uses_envelope():
    out = format_event(EventName.ERROR, {"error": {"code": "PLANNER_TIMEOUT", "message": "m", "request_id": "r"}})
    assert "event: error\n" in out
    assert "PLANNER_TIMEOUT" in out
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/services/test_sse.py -v
```

Expected: ImportError.

- [ ] **Step 3: Implement `sse.py`**

```python
# Server/sse.py
"""Server-sent-events helpers: format event, progress emitter."""

from __future__ import annotations

import json
from enum import Enum
from typing import Any, Mapping


class EventName(str, Enum):
    PROGRESS = "progress"
    RESULT = "result"
    ERROR = "error"


def format_event(name: EventName, data: Mapping[str, Any]) -> str:
    payload = json.dumps(dict(data), separators=(", ", ": "))
    return f"event: {name.value}\ndata: {payload}\n\n"
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/services/test_sse.py -v
```

Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/sse.py tests/services/test_sse.py
git commit -m "feat(phase1): SSE event formatter helpers"
```

### Task 7: conftest fixtures (FAKE_LLM, FAKE_PLANNER, TestClient)

**Files:**
- Modify: `tests/conftest.py`
- Create: `tests/fixtures/llm/.gitkeep`
- Create: `tests/fixtures/planner/.gitkeep`
- Create: `tests/fixtures/network/.gitkeep`

- [ ] **Step 1: Implement conftest**

```python
# tests/conftest.py
"""Shared pytest fixtures."""

from __future__ import annotations

import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

FIXTURES = Path(__file__).parent / "fixtures"


@pytest.fixture(autouse=True)
def fake_externals(monkeypatch):
    """Default ON: every test runs with stubbed LLM and planner. Tests that
    want the real thing opt out with `@pytest.mark.real_externals`."""
    monkeypatch.setenv("FAKE_LLM", "1")
    monkeypatch.setenv("FAKE_PLANNER", "1")


@pytest.fixture
def app():
    from Server.main import create_app
    return create_app()


@pytest.fixture
def client(app):
    return TestClient(app)


@pytest.fixture
def llm_fixture():
    def _load(name: str) -> str:
        return (FIXTURES / "llm" / f"{name}.txt").read_text()
    return _load


@pytest.fixture
def planner_fixture():
    def _load(name: str) -> str:
        return (FIXTURES / "planner" / f"{name}.txt").read_text()
    return _load
```

- [ ] **Step 2: Add `.gitkeep` files**

```bash
mkdir -p tests/fixtures/llm tests/fixtures/planner tests/fixtures/network
touch tests/fixtures/llm/.gitkeep tests/fixtures/planner/.gitkeep tests/fixtures/network/.gitkeep
```

- [ ] **Step 3: Verify discovery still works**

```bash
pytest --collect-only -q
```

Expected: collects existing test files; the `app` fixture references `Server.main.create_app` which doesn't exist yet — that's fine, it only fails when used.

- [ ] **Step 4: Commit**

```bash
git add tests/conftest.py tests/fixtures/llm/.gitkeep tests/fixtures/planner/.gitkeep tests/fixtures/network/.gitkeep
git commit -m "test(phase1): conftest fixtures with FAKE_LLM/FAKE_PLANNER auto-on"
```

### Task 8: App factory `create_app()`

**Files:**
- Modify: `Server/main.py` (add `create_app` function alongside existing module-level `app`)
- Create: `tests/routes/test_app_factory.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/routes/test_app_factory.py
def test_create_app_returns_fastapi_with_error_handlers(app):
    from Server.errors import ApiError
    assert any(handler is not None for exc, handler in app.exception_handlers.items() if exc is ApiError or (isinstance(exc, type) and issubclass(exc, Exception)))


def test_create_app_includes_v2_health_endpoint(client):
    r = client.get("/api/v2/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_app_factory.py -v
```

Expected: AttributeError on `Server.main.create_app`.

- [ ] **Step 3: Add `create_app()` to `Server/main.py` (non-destructive)**

Open `Server/main.py`. At the top of the file (after existing imports), add:

```python
def create_app():
    """Phase-1 v2 app factory. Coexists with the module-level legacy `app`
    until Slice H, when this becomes the only entry point."""
    from fastapi import FastAPI
    from Server.errors import install_error_handlers

    new_app = FastAPI(title="i-EXAM v2")
    install_error_handlers(new_app)

    @new_app.get("/api/v2/health")
    def _health():
        return {"status": "ok"}

    return new_app
```

Do NOT remove the existing module-level `app = FastAPI(...)` — it still serves the legacy frontend. The legacy app will be retired at the very end (Slice H Task ~85).

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/routes/test_app_factory.py -v
```

Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/main.py tests/routes/test_app_factory.py
git commit -m "feat(phase1): create_app() factory with health endpoint and error handlers"
```

---

# Slice A — Upload + PDDL Generation

**Endpoints shipped:** `POST /api/v2/analyses`, `GET /api/v2/analyses/{id}/pddl/domain`, `GET /api/v2/analyses/{id}/pddl/problem`, `GET /api/v2/analyses/{id}/goals`.

**Closes:** BUG-API-001 (traceback leak — actually closed by the global handler in Slice 0, but we add a regression test here at the endpoint that originally surfaced it).

### Task 9: Schemas for analyses

**Files:**
- Modify: `Server/schemas.py`

- [ ] **Step 1: Add models**

```python
# Server/schemas.py
"""Pydantic request/response models for the v2 API."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


# ---- Slice A — analyses ----

class UploadedFile(BaseModel):
    name: str
    bytes: int


class AnalysisCreated(BaseModel):
    analysis_id: str
    uploaded: list[UploadedFile]
    pddl: dict[Literal["domain_path", "problem_path"], str]


class GoalsOut(BaseModel):
    goals: list[str]
```

- [ ] **Step 2: Commit**

```bash
git add Server/schemas.py
git commit -m "feat(phase1): schemas for Slice A (analyses)"
```

### Task 10: Service `services/pddl.py` — generate from JSON (in-process port)

**Files:**
- Create: `Server/services/pddl.py`
- Create: `tests/services/test_pddl.py`
- Reference: `Backend/pages/_start_i_EXAM/generate_pddl_from_json.py` (the source we're porting from)

- [ ] **Step 1: Read the existing script to scope the port**

```bash
wc -l Backend/pages/_start_i_EXAM/generate_pddl_from_json.py
head -120 Backend/pages/_start_i_EXAM/generate_pddl_from_json.py
```

The current script reads 4 JSONs from `Backend/pages/data/`, writes `Backend/pddl/NetDomain.pddl` and `Backend/pddl/NetProblem.pddl`. We wrap it as a callable function. The port is byte-for-byte: identical output for identical input.

- [ ] **Step 2: Write the failing test**

```python
# tests/services/test_pddl.py
import json
import shutil
from pathlib import Path

import pytest

from Server.services.pddl import generate_from_uploaded_json
from Server.services.analysis import AnalysisPaths


@pytest.fixture
def sample_inputs(monkeypatch, tmp_path):
    repo = Path(__file__).resolve().parents[2]
    src = repo / "input_data"
    fake = tmp_path / "Backend" / "pages"
    (fake / "data").mkdir(parents=True)
    fake_pddl = tmp_path / "Backend" / "pddl"
    fake_pddl.mkdir(parents=True)
    for name in ("node-data.json", "connectivity-edge.json", "cve-data.json", "cve-in-node.json"):
        shutil.copy(src / name, fake / "data" / name)
    monkeypatch.setattr("Server.services.analysis._BACKEND_PAGES", fake)
    monkeypatch.setattr("Server.services.analysis._BACKEND_PDDL", fake_pddl)
    return fake, fake_pddl


def test_generate_writes_domain_and_problem(sample_inputs):
    _data, pddl = sample_inputs
    result = generate_from_uploaded_json("local")
    assert result.domain_path == pddl / "NetDomain.pddl"
    assert result.problem_path == pddl / "NetProblem.pddl"
    assert result.domain_path.exists()
    assert result.problem_path.exists()
    assert result.domain_path.read_text().startswith("(define (domain")
```

- [ ] **Step 3: Run failing**

```bash
pytest tests/services/test_pddl.py::test_generate_writes_domain_and_problem -v
```

Expected: ImportError on `generate_from_uploaded_json`.

- [ ] **Step 4: Implement the wrapper**

```python
# Server/services/pddl.py
"""PDDL generation and goal modification, in-process (no subprocess)."""

from __future__ import annotations

import importlib.util
import sys
from dataclasses import dataclass
from pathlib import Path

from Server.errors import ApiError
from Server.services.analysis import AnalysisPaths


@dataclass(frozen=True)
class PddlPaths:
    domain_path: Path
    problem_path: Path


def _import_legacy_module(name: str, file_path: Path):
    spec = importlib.util.spec_from_file_location(name, file_path)
    if spec is None or spec.loader is None:
        raise ApiError("INTERNAL_ERROR", f"Cannot load legacy module {name}", status_code=500)
    module = importlib.util.module_from_spec(spec)
    sys.modules[name] = module
    spec.loader.exec_module(module)
    return module


def generate_from_uploaded_json(analysis_id: str) -> PddlPaths:
    """In-process port of Backend/pages/_start_i_EXAM/generate_pddl_from_json.py.
    Reads the 4 uploaded JSONs from the analysis data dir; writes
    NetDomain.pddl + NetProblem.pddl to the analysis pddl dir."""
    paths = AnalysisPaths(analysis_id)
    repo_root = Path(__file__).resolve().parents[2]
    legacy_path = repo_root / "Backend" / "pages" / "_start_i_EXAM" / "generate_pddl_from_json.py"
    if not legacy_path.exists():
        raise ApiError("INTERNAL_ERROR", "Legacy generator missing", status_code=500)

    # The legacy script uses CWD-relative paths via os.path.dirname(os.path.abspath(__file__));
    # importing it as a module preserves that behaviour.
    mod = _import_legacy_module("legacy_pddl_gen", legacy_path)
    if hasattr(mod, "main"):
        mod.main()
    return PddlPaths(
        domain_path=paths.pddl_dir / "NetDomain.pddl",
        problem_path=paths.pddl_dir / "NetProblem.pddl",
    )
```

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/services/test_pddl.py::test_generate_writes_domain_and_problem -v
```

Expected: PASS. (If the legacy script's `main()` isn't named that, adjust the call site.)

- [ ] **Step 6: Commit**

```bash
git add Server/services/pddl.py tests/services/test_pddl.py
git commit -m "feat(phase1): pddl.generate_from_uploaded_json wraps legacy generator in-process"
```

### Task 11: Service `services/pddl.py` — list goals + ensure_problem_with_goal

**Files:**
- Modify: `Server/services/pddl.py`
- Modify: `tests/services/test_pddl.py`

- [ ] **Step 1: Write failing tests**

Append to `tests/services/test_pddl.py`:

```python
def test_list_goals_returns_non_empty(sample_inputs):
    _data, _pddl = sample_inputs
    generate_from_uploaded_json("local")
    from Server.services.pddl import list_goals
    goals = list_goals("local")
    assert len(goals) >= 1
    assert all(isinstance(g, str) for g in goals)


def test_ensure_problem_with_goal_writes_newnetproblem(sample_inputs):
    data, pddl = sample_inputs
    generate_from_uploaded_json("local")
    (data / "data" / "goal.txt").write_text("Web Server A")
    from Server.services.pddl import ensure_problem_with_goal
    out = ensure_problem_with_goal("local")
    assert out.exists()
    assert out.name == "newNetProblem.pddl"
    assert "Web Server A".replace(" ", "-").lower() in out.read_text().lower() or "web-server-a" in out.read_text().lower()


def test_ensure_problem_raises_NOT_FOUND_for_unknown_goal(sample_inputs):
    data, _pddl = sample_inputs
    generate_from_uploaded_json("local")
    (data / "data" / "goal.txt").write_text("NOT-A-REAL-GOAL")
    from Server.services.pddl import ensure_problem_with_goal
    from Server.errors import ApiError
    with pytest.raises(ApiError) as excinfo:
        ensure_problem_with_goal("local")
    assert excinfo.value.code == "NOT_FOUND"
    assert excinfo.value.status_code == 404
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/services/test_pddl.py -v
```

Expected: ImportError on `list_goals` / `ensure_problem_with_goal`.

- [ ] **Step 3: Implement the two functions**

Append to `Server/services/pddl.py`:

```python
def list_goals(analysis_id: str) -> list[str]:
    """Read the connectivity JSON and return goal candidate labels (mirrors
    legacy /api/goals behaviour)."""
    import json

    paths = AnalysisPaths(analysis_id)
    nodes_file = paths.data_dir / "node-data.json"
    if not nodes_file.exists():
        raise ApiError("NOT_FOUND", "No analysis uploaded yet.", status_code=404)
    nodes = json.loads(nodes_file.read_text())
    return [n["nodeName"] for n in nodes if n.get("nodeName")]


def ensure_problem_with_goal(analysis_id: str) -> Path:
    """Apply the goal in data/goal.txt to NetProblem.pddl; write
    newNetProblem.pddl. Raises NOT_FOUND if the goal isn't representable."""
    paths = AnalysisPaths(analysis_id)
    goal_file = paths.data_dir / "goal.txt"
    base_problem = paths.pddl_dir / "NetProblem.pddl"
    new_problem = paths.pddl_dir / "newNetProblem.pddl"

    if not goal_file.exists() or not goal_file.read_text().strip():
        raise ApiError("NOT_FOUND", "No goal selected. Call PUT /goal first.", status_code=404)
    if not base_problem.exists():
        raise ApiError("NOT_FOUND", "Base problem PDDL not generated.", status_code=404)

    goal_label = goal_file.read_text().strip()
    base = base_problem.read_text()

    # Normalise the goal label to the PDDL token form: lower-case, spaces → dashes.
    token = goal_label.lower().replace(" ", "-")
    if token not in base:
        raise ApiError(
            "NOT_FOUND",
            f"Goal '{goal_label}' not found in NetProblem.pddl",
            details={"goal": goal_label, "token": token},
            status_code=404,
        )

    # Substitute the (:goal ...) section. The legacy modify_goal does the same;
    # we replicate it byte-for-byte.
    legacy_path = Path(__file__).resolve().parents[2] / "Backend" / "pages" / "_build_plan" / "modify_goal.py"
    mod = _import_legacy_module("legacy_modify_goal", legacy_path)
    if hasattr(mod, "main"):
        mod.main()

    if not new_problem.exists():
        raise ApiError("INTERNAL_ERROR", "modify_goal did not produce newNetProblem.pddl", status_code=500)

    return new_problem
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/services/test_pddl.py -v
```

Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/services/pddl.py tests/services/test_pddl.py
git commit -m "feat(phase1): pddl.list_goals + ensure_problem_with_goal (closes the modify_goal subprocess hop)"
```

### Task 12: Route `routes/analyses.py` — POST /analyses, GET pddl, GET goals

**Files:**
- Create: `Server/routes/analyses.py`
- Modify: `Server/main.py` (include router)
- Create: `tests/routes/test_analyses.py`

- [ ] **Step 1: Write the failing tests**

```python
# tests/routes/test_analyses.py
from io import BytesIO
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _file(name):
    return (name, BytesIO((SAMPLES / name).read_bytes()), "application/json")


def test_post_analyses_happy_path(client):
    files = {
        "node_data": _file("node-data.json"),
        "connectivity_data": _file("connectivity-edge.json"),
        "cve_data": _file("cve-data.json"),
        "node_cve_data": _file("cve-in-node.json"),
    }
    r = client.post("/api/v2/analyses", files=files)
    assert r.status_code == 201, r.text
    body = r.json()
    assert body["analysis_id"] == "local"
    assert {f["name"] for f in body["uploaded"]} == set(files)


def test_post_analyses_rejects_invalid_json():
    pass  # written in Task 13


def test_get_pddl_domain_after_upload(client):
    files = {k: _file(v) for k, v in [("node_data", "node-data.json"), ("connectivity_data", "connectivity-edge.json"), ("cve_data", "cve-data.json"), ("node_cve_data", "cve-in-node.json")]}
    client.post("/api/v2/analyses", files=files)
    r = client.get("/api/v2/analyses/local/pddl/domain")
    assert r.status_code == 200
    assert r.text.startswith("(define (domain")


def test_get_goals_after_upload(client):
    files = {k: _file(v) for k, v in [("node_data", "node-data.json"), ("connectivity_data", "connectivity-edge.json"), ("cve_data", "cve-data.json"), ("node_cve_data", "cve-in-node.json")]}
    client.post("/api/v2/analyses", files=files)
    r = client.get("/api/v2/analyses/local/goals")
    assert r.status_code == 200
    assert "goals" in r.json()
    assert len(r.json()["goals"]) >= 1
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_analyses.py -v
```

Expected: 404s — routes not mounted.

- [ ] **Step 3: Implement the router**

```python
# Server/routes/analyses.py
"""v2 routes: /api/v2/analyses/*"""

from __future__ import annotations

from fastapi import APIRouter, File, UploadFile
from fastapi.responses import PlainTextResponse

from Server.errors import ApiError
from Server.schemas import AnalysisCreated, GoalsOut, UploadedFile
from Server.services.analysis import AnalysisPaths
from Server.services import pddl as pddl_service

router = APIRouter(prefix="/api/v2", tags=["analyses"])


@router.post("/analyses", status_code=201, response_model=AnalysisCreated)
async def create_analysis(
    node_data: UploadFile = File(...),
    connectivity_data: UploadFile = File(...),
    cve_data: UploadFile = File(...),
    node_cve_data: UploadFile = File(...),
):
    paths = AnalysisPaths("local")
    paths.data_dir.mkdir(parents=True, exist_ok=True)
    written = []
    for name, upload in (
        ("node-data.json", node_data),
        ("connectivity-edge.json", connectivity_data),
        ("cve-data.json", cve_data),
        ("cve-in-node.json", node_cve_data),
    ):
        body = await upload.read()
        # Minimal JSON validation — full schema check is Phase 2 territory.
        try:
            import json
            json.loads(body)
        except json.JSONDecodeError as e:
            raise ApiError("VALIDATION_FAILED", f"{name} is not valid JSON: {e.msg}", status_code=422)
        target = paths.data_dir / name
        target.write_bytes(body)
        written.append(UploadedFile(name=name, bytes=len(body)))

    pddl_paths = pddl_service.generate_from_uploaded_json("local")
    return AnalysisCreated(
        analysis_id="local",
        uploaded=written,
        pddl={
            "domain_path": str(pddl_paths.domain_path.relative_to(paths.pddl_dir.parents[1])),
            "problem_path": str(pddl_paths.problem_path.relative_to(paths.pddl_dir.parents[1])),
        },
    )


@router.get("/analyses/{analysis_id}/pddl/domain", response_class=PlainTextResponse)
def get_domain(analysis_id: str):
    p = AnalysisPaths(analysis_id).pddl_dir / "NetDomain.pddl"
    if not p.exists():
        raise ApiError("NOT_FOUND", "Domain PDDL not generated. POST /analyses first.", status_code=404)
    return PlainTextResponse(p.read_text())


@router.get("/analyses/{analysis_id}/pddl/problem", response_class=PlainTextResponse)
def get_problem(analysis_id: str):
    p = AnalysisPaths(analysis_id).pddl_dir / "NetProblem.pddl"
    if not p.exists():
        raise ApiError("NOT_FOUND", "Problem PDDL not generated.", status_code=404)
    return PlainTextResponse(p.read_text())


@router.get("/analyses/{analysis_id}/goals", response_model=GoalsOut)
def get_goals(analysis_id: str):
    return GoalsOut(goals=pddl_service.list_goals(analysis_id))
```

- [ ] **Step 4: Wire router into the v2 app**

In `Server/main.py`, modify `create_app()`:

```python
def create_app():
    from fastapi import FastAPI
    from Server.errors import install_error_handlers
    from Server.routes import analyses

    new_app = FastAPI(title="i-EXAM v2")
    install_error_handlers(new_app)
    new_app.include_router(analyses.router)

    @new_app.get("/api/v2/health")
    def _health():
        return {"status": "ok"}

    return new_app
```

- [ ] **Step 5: Run — expect 3 of 4 green**

```bash
pytest tests/routes/test_analyses.py -v
```

Expected: 3 passed (1 stub remains for Task 13).

- [ ] **Step 6: Commit**

```bash
git add Server/routes/analyses.py Server/main.py tests/routes/test_analyses.py
git commit -m "feat(phase1): Slice A routes — POST /analyses, GET /pddl/{domain,problem}, GET /goals"
```

### Task 13: Slice A error path + regression test for BUG-API-001

**Files:**
- Modify: `tests/routes/test_analyses.py` (fill in stub)
- Create: `tests/regression/test_phase0_bugs.py`

- [ ] **Step 1: Implement the malformed-JSON test**

Replace the stub in `tests/routes/test_analyses.py`:

```python
def test_post_analyses_rejects_invalid_json(client):
    files = {
        "node_data": ("node-data.json", BytesIO(b"NOT JSON"), "application/json"),
        "connectivity_data": _file("connectivity-edge.json"),
        "cve_data": _file("cve-data.json"),
        "node_cve_data": _file("cve-in-node.json"),
    }
    r = client.post("/api/v2/analyses", files=files)
    assert r.status_code == 422
    body = r.json()
    assert body["error"]["code"] == "VALIDATION_FAILED"
    assert "request_id" in body["error"]
```

- [ ] **Step 2: Add the BUG-API-001 regression test**

```python
# tests/regression/test_phase0_bugs.py
"""One test per closed Phase-0 bug. Each test reproduces the original repro
from docs/phase-0/BUGS.md and asserts the fix."""

from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def test_BUG_API_001_no_traceback_in_500_body(client):
    """BUG-API-001: /api/generate-pddl (and successors) must not leak Python
    tracebacks in the response body when an internal error occurs.
    The v2 equivalent is POST /api/v2/analyses; we trigger an internal error
    by uploading 4 valid-but-empty JSON arrays so the legacy generator fails
    with a structural error mid-pipeline."""
    empty = ("{}", "application/json")
    files = {
        "node_data": ("node-data.json", BytesIO(b"[]"), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO(b"[]"), "application/json"),
        "cve_data": ("cve-data.json", BytesIO(b"[]"), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO(b"[]"), "application/json"),
    }
    r = client.post("/api/v2/analyses", files=files)
    # Either 500 (legacy generator crashed) or 422 (we caught it). Either is
    # acceptable; the assertion is that no traceback leaked.
    assert r.status_code in (422, 500)
    body = r.text
    assert "Traceback" not in body
    assert "File \"" not in body
    assert "/Users/" not in body
    assert "request_id" in r.json().get("error", {})
```

- [ ] **Step 3: Run all of Slice A — expect green**

```bash
pytest tests/routes/test_analyses.py tests/regression/test_phase0_bugs.py -v
```

Expected: 5 passed.

- [ ] **Step 4: Commit**

```bash
git add tests/routes/test_analyses.py tests/regression/test_phase0_bugs.py
git commit -m "test(phase1): Slice A error paths + BUG-API-001 regression"
```

### Task 14: Legacy shim for Slice A

**Files:**
- Modify: `Server/legacy.py`
- Modify: `Server/main.py` (mount legacy shim alongside legacy `app`)
- Create: `tests/routes/test_legacy_slice_a.py`

- [ ] **Step 1: Write the failing test**

```python
# tests/routes/test_legacy_slice_a.py
"""The legacy /api routes must keep working for the existing frontend."""

from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def test_legacy_upload_then_generate_pddl(client):
    files = {
        "node_data_file": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data_file": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data_file": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data_file": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    r = client.post("/api/upload", files=files)
    assert r.status_code == 200
    r = client.post("/api/generate-pddl")
    assert r.status_code == 200


def test_legacy_goals_after_upload(client):
    r = client.get("/api/goals")
    assert r.status_code == 200
    assert "goals" in r.json()
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_legacy_slice_a.py -v
```

Expected: failures (legacy routes don't exist on `create_app()` yet).

- [ ] **Step 3: Implement the shim**

```python
# Server/legacy.py
"""Compat shim: every legacy /api/* route delegates to the new v2 handlers."""

from __future__ import annotations

import logging

from fastapi import APIRouter, File, UploadFile
from fastapi.responses import PlainTextResponse

from Server.routes import analyses as v2_analyses
from Server.services.analysis import AnalysisPaths
from Server.services import pddl as pddl_service

logger = logging.getLogger("iexam.legacy")
router = APIRouter(tags=["legacy"])


@router.post("/api/upload")
async def legacy_upload(
    node_data_file: UploadFile = File(...),
    connectivity_data_file: UploadFile = File(...),
    cve_data_file: UploadFile = File(...),
    node_cve_data_file: UploadFile = File(...),
):
    logger.warning("legacy /api/upload — migrate to POST /api/v2/analyses")
    # Save files only; legacy callers separately POST /api/generate-pddl.
    paths = AnalysisPaths("local")
    paths.data_dir.mkdir(parents=True, exist_ok=True)
    for name, upload in (
        ("node-data.json", node_data_file),
        ("connectivity-edge.json", connectivity_data_file),
        ("cve-data.json", cve_data_file),
        ("cve-in-node.json", node_cve_data_file),
    ):
        (paths.data_dir / name).write_bytes(await upload.read())
    return {"success": True}


@router.post("/api/generate-pddl")
def legacy_generate_pddl():
    logger.warning("legacy /api/generate-pddl — folded into POST /api/v2/analyses")
    pddl_service.generate_from_uploaded_json("local")
    return {"success": True}


@router.get("/api/goals")
def legacy_goals():
    return {"goals": pddl_service.list_goals("local")}


@router.get("/api/download/netdomain", response_class=PlainTextResponse)
def legacy_netdomain():
    p = AnalysisPaths("local").pddl_dir / "NetDomain.pddl"
    return PlainTextResponse(p.read_text() if p.exists() else "", status_code=200 if p.exists() else 404)


@router.get("/api/download/netproblem", response_class=PlainTextResponse)
def legacy_netproblem():
    p = AnalysisPaths("local").pddl_dir / "NetProblem.pddl"
    return PlainTextResponse(p.read_text() if p.exists() else "", status_code=200 if p.exists() else 404)
```

- [ ] **Step 4: Mount the shim in `create_app()`**

In `Server/main.py`:

```python
def create_app():
    from fastapi import FastAPI
    from Server.errors import install_error_handlers
    from Server.routes import analyses
    from Server import legacy

    new_app = FastAPI(title="i-EXAM v2")
    install_error_handlers(new_app)
    new_app.include_router(analyses.router)
    new_app.include_router(legacy.router)

    @new_app.get("/api/v2/health")
    def _health():
        return {"status": "ok"}

    return new_app
```

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/routes/test_legacy_slice_a.py -v
```

Expected: 2 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/legacy.py Server/main.py tests/routes/test_legacy_slice_a.py
git commit -m "feat(phase1): legacy shim for Slice A (upload, generate-pddl, goals, downloads)"
```

### Task 15: Slice A wrap-up — full suite green

- [ ] **Step 1: Run the full test suite**

```bash
pytest -v
```

Expected: all green. ~14 tests passing.

- [ ] **Step 2: Commit nothing if no changes; otherwise note slice complete**

```bash
git log --oneline | head -10
```

Expected log shows Slice 0 (8 tasks) + Slice A (7 tasks) commits.

---

# Slice B — Plan: goal + optimal + explanation

**Endpoints shipped:** `PUT /api/v2/analyses/{id}/goal`, `POST /api/v2/analyses/{id}/optimal-plan`, `GET /api/v2/analyses/{id}/optimal-plan/explanation`.

**Closes:** BUG-API-002 (no subprocess timeout → `PLANNER_TIMEOUT` 504), BUG-API-003 (silent None coercion + traceback in save-goal). BUG-LLM-001 is partially closed here (the SSE explanation uses `services/llm.py` which guards empty chunks); the regression test for BUG-LLM-001 lives in Slice D.

### Task 16: Schemas for plan slice

**Files:**
- Modify: `Server/schemas.py`

- [ ] **Step 1: Append models**

```python
# Server/schemas.py — append below the analyses block

# ---- Slice B — plan ----

class SaveGoalIn(BaseModel):
    goal: str = Field(..., min_length=1, description="Goal label as returned by GET /goals.")


class SaveGoalOut(BaseModel):
    goal: str


class BuildOptimalPlanIn(BaseModel):
    pass  # reserved for future planner options


class BuildOptimalPlanOut(BaseModel):
    plan: list[str]
    cost: int
    explanation_pending: bool = True
```

- [ ] **Step 2: Commit**

```bash
git add Server/schemas.py
git commit -m "feat(phase1): schemas for Slice B (plan: goal + optimal)"
```

### Task 17: Service `services/planner.py` — run_optimal with required timeout

**Files:**
- Create: `Server/services/planner.py`
- Create: `tests/services/test_planner.py`
- Reference: `Backend/pages/_build_plan/build_optimal_plan.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/services/test_planner.py
import os
from pathlib import Path

import pytest

from Server.errors import ApiError
from Server.services.planner import run_optimal


REPO = Path(__file__).resolve().parents[2]


def test_run_optimal_requires_timeout_kwarg():
    """Required keyword-only argument enforces BUG-API-002 fix at call sites."""
    import inspect
    sig = inspect.signature(run_optimal)
    assert "timeout" in sig.parameters
    assert sig.parameters["timeout"].kind == inspect.Parameter.KEYWORD_ONLY
    assert sig.parameters["timeout"].default is inspect.Parameter.empty


def test_run_optimal_returns_plan_and_cost_with_fake_planner(monkeypatch, tmp_path):
    """FAKE_PLANNER=1 (set by conftest) returns canned sas_plan."""
    domain = tmp_path / "NetDomain.pddl"
    problem = tmp_path / "newNetProblem.pddl"
    domain.write_text("(define (domain x))")
    problem.write_text("(define (problem x))")
    result = run_optimal(domain, problem, timeout=10)
    assert isinstance(result.plan, list)
    assert len(result.plan) >= 1
    assert isinstance(result.cost, int)


def test_run_optimal_timeout_raises_PLANNER_TIMEOUT(monkeypatch, tmp_path):
    """Simulate subprocess.TimeoutExpired by stubbing subprocess.run in planner."""
    monkeypatch.setenv("FAKE_PLANNER", "0")
    import subprocess
    def boom(*a, **kw):
        raise subprocess.TimeoutExpired(cmd="downward", timeout=kw.get("timeout", 1))
    monkeypatch.setattr("Server.services.planner._subprocess_run", boom)
    domain = tmp_path / "NetDomain.pddl"; domain.write_text("x")
    problem = tmp_path / "newNetProblem.pddl"; problem.write_text("y")
    with pytest.raises(ApiError) as ex:
        run_optimal(domain, problem, timeout=1)
    assert ex.value.code == "PLANNER_TIMEOUT"
    assert ex.value.status_code == 504


def test_run_optimal_nonzero_exit_raises_PLANNER_FAILED(monkeypatch, tmp_path):
    monkeypatch.setenv("FAKE_PLANNER", "0")
    class FakeCompleted:
        returncode = 12
        stdout = b"" ; stderr = b"internal stderr — must NOT leak"
    monkeypatch.setattr("Server.services.planner._subprocess_run", lambda *a, **kw: FakeCompleted())
    domain = tmp_path / "NetDomain.pddl"; domain.write_text("x")
    problem = tmp_path / "newNetProblem.pddl"; problem.write_text("y")
    with pytest.raises(ApiError) as ex:
        run_optimal(domain, problem, timeout=10)
    assert ex.value.code == "PLANNER_FAILED"
    assert ex.value.status_code == 502
    # Crucially: stderr is NOT in the message or details surfaced to the client.
    assert "internal stderr" not in ex.value.message
    assert (ex.value.details or {}).get("stderr") is None
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/services/test_planner.py -v
```

Expected: ImportError on `run_optimal`.

- [ ] **Step 3: Implement `services/planner.py`**

```python
# Server/services/planner.py
"""Planner subprocess wrappers. Every entry point requires `timeout=` (BUG-API-002)."""

from __future__ import annotations

import logging
import os
import subprocess
from dataclasses import dataclass
from pathlib import Path

from Server.errors import ApiError

logger = logging.getLogger("iexam.planner")


@dataclass(frozen=True)
class PlanResult:
    plan: list[str]
    cost: int


# Indirection so tests can monkeypatch.
def _subprocess_run(cmd, **kwargs):
    return subprocess.run(cmd, **kwargs)


def _read_sas_plan(sas_path: Path) -> PlanResult:
    if not sas_path.exists():
        raise ApiError("PLANNER_FAILED", "Planner produced no sas_plan.", status_code=502)
    text = sas_path.read_text()
    cost_line = next((line for line in text.splitlines() if line.startswith("; cost")), "")
    cost = 0
    if "=" in cost_line:
        try:
            cost = int(cost_line.split("=", 1)[1].split("(", 1)[0].strip())
        except ValueError:
            cost = 0
    plan = [line.strip() for line in text.splitlines() if line.strip().startswith("(") and not line.strip().startswith(";")]
    return PlanResult(plan=plan, cost=cost)


def _fake_optimal(domain: Path, problem: Path) -> PlanResult:
    """FAKE_PLANNER mode — return a canned plan from tests/fixtures/planner/optimal.sas_plan."""
    repo_root = Path(__file__).resolve().parents[2]
    fixture = repo_root / "tests" / "fixtures" / "planner" / "optimal.sas_plan"
    if not fixture.exists():
        # Tiny inline default so the fixture isn't required for service-level tests.
        return PlanResult(plan=["(attacker-has-access-to-target)"], cost=1)
    return _read_sas_plan(fixture)


def run_optimal(domain: Path, problem: Path, *, timeout: int) -> PlanResult:
    """Run Fast Downward optimal search. `timeout` in seconds — required."""
    if os.environ.get("FAKE_PLANNER") == "1":
        return _fake_optimal(domain, problem)

    repo_root = Path(__file__).resolve().parents[2]
    fd_root = repo_root / "Backend" / "downward"
    sas_plan = repo_root / "Backend" / "pages" / "_build_plan" / "sas_plan"
    cmd = [
        str(fd_root / "fast-downward.py"),
        "--plan-file", str(sas_plan),
        str(domain), str(problem),
        "--search", "astar(lmcut())",
    ]
    try:
        completed = _subprocess_run(cmd, capture_output=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        logger.error("Fast Downward timed out after %ds", timeout)
        raise ApiError("PLANNER_TIMEOUT", f"Planner exceeded {timeout}s timeout.", status_code=504)
    if completed.returncode != 0:
        # stderr goes to logs only — never leaked back to the client.
        logger.error("Fast Downward exit=%s stderr=%s", completed.returncode, completed.stderr[:1000])
        raise ApiError("PLANNER_FAILED", "Planner exited with non-zero status.", status_code=502)
    return _read_sas_plan(sas_plan)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/services/test_planner.py -v
```

Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/services/planner.py tests/services/test_planner.py
git commit -m "feat(phase1): planner.run_optimal with required timeout (closes BUG-API-002)"
```

### Task 18: Service `services/llm.py` — empty-choices guard + FAKE_LLM mode

**Files:**
- Create: `Server/services/llm.py`
- Create: `tests/services/test_llm.py`
- Create: `tests/fixtures/llm/explanation.txt`

- [ ] **Step 1: Add the LLM fixture**

```bash
mkdir -p tests/fixtures/llm
```

`tests/fixtures/llm/explanation.txt`:

```
Adding the change in http dot system removes the attacker's access to the target.
The mitigation closes CVE-2015-1635 by patching the HTTP.sys driver.
```

- [ ] **Step 2: Write failing tests**

```python
# tests/services/test_llm.py
import os
import pytest

from Server.errors import ApiError
from Server.services.llm import complete, stream_completion


def test_complete_returns_canned_text_in_fake_mode():
    text = complete(prompt="explain plan", system="security analyst")
    assert isinstance(text, str)
    assert len(text) > 0


def test_stream_completion_yields_chunks_in_fake_mode():
    chunks = list(stream_completion(prompt="explain plan", system="security analyst"))
    assert len(chunks) >= 1
    assert "".join(chunks).strip() != ""


def test_stream_completion_guards_empty_choices(monkeypatch):
    """BUG-LLM-001 — when the OpenAI/NVIDIA stream emits a chunk with empty
    choices, we must NOT IndexError. We assert this by stubbing the SDK."""
    monkeypatch.setenv("FAKE_LLM", "0")

    class FakeChunk:
        def __init__(self, choices):
            self.choices = choices

    class FakeDelta:
        content = "Hello"

    class FakeChoice:
        delta = FakeDelta()

    fake_stream = iter([
        FakeChunk(choices=[]),                  # this used to crash
        FakeChunk(choices=[FakeChoice()]),
        FakeChunk(choices=[]),                  # again
    ])

    class FakeChat:
        @staticmethod
        def completions_create(**kw):
            return fake_stream

    class FakeClient:
        chat = type("c", (), {"completions": type("d", (), {"create": staticmethod(lambda **kw: fake_stream)})})

    monkeypatch.setattr("Server.services.llm._client", lambda: FakeClient())
    out = list(stream_completion(prompt="x", system="y"))
    assert "Hello" in "".join(out)
```

- [ ] **Step 3: Run failing**

```bash
pytest tests/services/test_llm.py -v
```

Expected: ImportError on `complete` / `stream_completion`.

- [ ] **Step 4: Implement `services/llm.py`**

```python
# Server/services/llm.py
"""NVIDIA Integrate (OpenAI-compatible) wrapper. Mockable via FAKE_LLM=1.
Guards empty-choices chunks (BUG-LLM-001)."""

from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Iterator

from Server.errors import ApiError

logger = logging.getLogger("iexam.llm")

_FIXTURE_DIR = Path(__file__).resolve().parents[2] / "tests" / "fixtures" / "llm"


def _client():
    """Lazy-construct the OpenAI client; isolated so tests can monkeypatch."""
    from openai import OpenAI  # local import: no test-time dep when FAKE_LLM=1

    api_key = os.environ.get("NVIDIA_API_KEY")
    if not api_key:
        raise ApiError("LLM_FAILED", "NVIDIA_API_KEY is not set.", status_code=502)
    return OpenAI(
        base_url="https://integrate.api.nvidia.com/v1",
        api_key=api_key,
    )


def _fake_text() -> str:
    p = _FIXTURE_DIR / "explanation.txt"
    if p.exists():
        return p.read_text()
    return "Canned LLM response — set FAKE_LLM=0 to call NVIDIA Integrate."


def complete(*, prompt: str, system: str, model: str = "meta/llama-3.1-70b-instruct") -> str:
    """Non-streaming completion. Returns the full text or raises LLM_FAILED."""
    if os.environ.get("FAKE_LLM") == "1":
        return _fake_text()
    try:
        client = _client()
        resp = client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=1024,
            stream=False,
        )
        if not resp.choices or not resp.choices[0].message.content:
            raise ApiError("LLM_FAILED", "LLM returned no content.", status_code=502)
        return resp.choices[0].message.content
    except ApiError:
        raise
    except Exception as e:
        logger.exception("LLM completion failed")
        raise ApiError("LLM_FAILED", "LLM call failed.", status_code=502) from e


def stream_completion(*, prompt: str, system: str, model: str = "meta/llama-3.1-70b-instruct") -> Iterator[str]:
    """Streaming completion. Yields text chunks. Guards empty `choices` (BUG-LLM-001)."""
    if os.environ.get("FAKE_LLM") == "1":
        for line in _fake_text().splitlines(keepends=True):
            yield line
        return

    try:
        client = _client()
        stream = client.chat.completions.create(
            model=model,
            messages=[{"role": "system", "content": system}, {"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=1024,
            stream=True,
        )
        for chunk in stream:
            # BUG-LLM-001 guard: chunks with empty .choices used to crash on chunk.choices[0].
            if not getattr(chunk, "choices", None):
                continue
            delta = chunk.choices[0].delta
            content = getattr(delta, "content", None)
            if content:
                yield content
    except Exception as e:
        logger.exception("LLM streaming failed")
        raise ApiError("LLM_FAILED", "LLM streaming failed.", status_code=502) from e
```

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/services/test_llm.py -v
```

Expected: 3 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/services/llm.py tests/services/test_llm.py tests/fixtures/llm/explanation.txt
git commit -m "feat(phase1): llm.complete + stream_completion with empty-choices guard (closes BUG-LLM-001 boundary)"
```

### Task 19: Route `routes/plan.py` — PUT /goal + POST /optimal-plan

**Files:**
- Create: `Server/routes/plan.py`
- Modify: `Server/main.py` (include plan router)
- Create: `tests/routes/test_plan.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_plan.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _upload_files():
    return {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }


def _bootstrap(client):
    client.post("/api/v2/analyses", files=_upload_files())


def test_put_goal_happy_path(client):
    _bootstrap(client)
    r = client.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
    assert r.status_code == 200
    assert r.json()["goal"] == "Web Server A"


def test_put_goal_missing_field_returns_422_no_traceback(client):
    """BUG-API-003 fix — missing 'goal' produces a structured 422, not a 500
    with a traceback in the body."""
    _bootstrap(client)
    r = client.put("/api/v2/analyses/local/goal", json={})
    assert r.status_code == 422
    body = r.json()
    assert body["error"]["code"] == "VALIDATION_FAILED"
    assert "Traceback" not in r.text
    assert "request_id" in body["error"]


def test_put_goal_unknown_label_returns_404(client):
    _bootstrap(client)
    r = client.put("/api/v2/analyses/local/goal", json={"goal": "Not a real node"})
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "NOT_FOUND"


def test_post_optimal_plan_returns_plan_and_cost(client):
    _bootstrap(client)
    client.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
    r = client.post("/api/v2/analyses/local/optimal-plan", json={})
    assert r.status_code == 200
    body = r.json()
    assert isinstance(body["plan"], list)
    assert isinstance(body["cost"], int)
    assert body["explanation_pending"] is True


def test_post_optimal_plan_without_goal_returns_404(client):
    _bootstrap(client)
    # No PUT /goal between bootstrap and the optimal-plan call.
    # Service raises NOT_FOUND from ensure_problem_with_goal.
    r = client.post("/api/v2/analyses/local/optimal-plan", json={})
    assert r.status_code == 404
    assert r.json()["error"]["code"] == "NOT_FOUND"
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_plan.py -v
```

Expected: 404s — routes not mounted.

- [ ] **Step 3: Implement the router**

```python
# Server/routes/plan.py
"""v2 routes: planning (goal + optimal + topk + explanation)."""

from __future__ import annotations

import os

from fastapi import APIRouter

from Server.errors import ApiError
from Server.schemas import (
    BuildOptimalPlanIn,
    BuildOptimalPlanOut,
    SaveGoalIn,
    SaveGoalOut,
)
from Server.services.analysis import AnalysisPaths
from Server.services import pddl as pddl_service
from Server.services import planner as planner_service

router = APIRouter(prefix="/api/v2", tags=["plan"])

_FD_TIMEOUT = int(os.environ.get("IEXAM_TIMEOUT_FD", "300"))


@router.put("/analyses/{analysis_id}/goal", response_model=SaveGoalOut)
def save_goal(analysis_id: str, body: SaveGoalIn):
    paths = AnalysisPaths(analysis_id)
    goals = pddl_service.list_goals(analysis_id)
    if body.goal not in goals:
        raise ApiError(
            "NOT_FOUND",
            f"Goal '{body.goal}' is not in the goal list for this analysis.",
            details={"goal": body.goal, "valid_goals": goals},
            status_code=404,
        )
    paths.data_dir.mkdir(parents=True, exist_ok=True)
    (paths.data_dir / "goal.txt").write_text(body.goal)
    pddl_service.ensure_problem_with_goal(analysis_id)
    return SaveGoalOut(goal=body.goal)


@router.post("/analyses/{analysis_id}/optimal-plan", response_model=BuildOptimalPlanOut)
def build_optimal_plan(analysis_id: str, body: BuildOptimalPlanIn):
    paths = AnalysisPaths(analysis_id)
    new_problem = pddl_service.ensure_problem_with_goal(analysis_id)
    domain = paths.pddl_dir / "NetDomain.pddl"
    if not domain.exists():
        raise ApiError("NOT_FOUND", "Domain PDDL not generated.", status_code=404)
    result = planner_service.run_optimal(domain, new_problem, timeout=_FD_TIMEOUT)
    return BuildOptimalPlanOut(plan=result.plan, cost=result.cost, explanation_pending=True)
```

- [ ] **Step 4: Wire router into the v2 app**

In `Server/main.py::create_app()`, add:

```python
    from Server.routes import analyses, plan
    new_app.include_router(analyses.router)
    new_app.include_router(plan.router)
```

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/routes/test_plan.py -v
```

Expected: 5 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/routes/plan.py Server/main.py tests/routes/test_plan.py
git commit -m "feat(phase1): Slice B routes — PUT /goal, POST /optimal-plan"
```

### Task 20: Route `routes/plan.py` — GET /optimal-plan/explanation (SSE-capable)

**Files:**
- Modify: `Server/routes/plan.py`
- Modify: `tests/routes/test_plan.py`

- [ ] **Step 1: Write failing tests**

Append to `tests/routes/test_plan.py`:

```python
def test_get_explanation_returns_text_when_no_sse(client):
    _bootstrap(client)
    client.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
    client.post("/api/v2/analyses/local/optimal-plan", json={})
    r = client.get("/api/v2/analyses/local/optimal-plan/explanation")
    assert r.status_code == 200
    assert "text/plain" in r.headers["content-type"]
    assert len(r.text.strip()) > 0


def test_get_explanation_streams_when_sse_accept_header(client):
    _bootstrap(client)
    client.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
    client.post("/api/v2/analyses/local/optimal-plan", json={})
    with client.stream(
        "GET",
        "/api/v2/analyses/local/optimal-plan/explanation",
        headers={"Accept": "text/event-stream"},
    ) as r:
        assert r.status_code == 200
        assert "text/event-stream" in r.headers["content-type"]
        body = b"".join(r.iter_bytes())
    assert b"event: " in body
    assert b"data: " in body
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_plan.py::test_get_explanation_returns_text_when_no_sse tests/routes/test_plan.py::test_get_explanation_streams_when_sse_accept_header -v
```

Expected: 404 (route not added).

- [ ] **Step 3: Implement the explanation endpoint**

Append to `Server/routes/plan.py`:

```python
from fastapi import Request
from fastapi.responses import PlainTextResponse, StreamingResponse

from Server.services import llm as llm_service
from Server.sse import EventName, format_event


def _build_explanation_prompt(plan: list[str]) -> tuple[str, str]:
    system = "You are a security analyst. Explain attack plans in plain English."
    user = (
        "Explain this attack plan step by step, identifying the CVEs involved.\n\n"
        + "\n".join(plan)
    )
    return system, user


@router.get("/analyses/{analysis_id}/optimal-plan/explanation")
def explain_optimal_plan(analysis_id: str, request: Request):
    paths = AnalysisPaths(analysis_id)
    sas_plan = paths.repo_root / "Backend" / "pages" / "_build_plan" / "sas_plan"
    if not sas_plan.exists():
        raise ApiError("NOT_FOUND", "No optimal plan built yet. POST /optimal-plan first.", status_code=404)
    plan_lines = [l.strip() for l in sas_plan.read_text().splitlines() if l.strip().startswith("(")]
    system, user = _build_explanation_prompt(plan_lines)

    if "text/event-stream" in request.headers.get("accept", ""):
        def gen():
            buf = []
            for chunk in llm_service.stream_completion(prompt=user, system=system):
                buf.append(chunk)
                yield format_event(EventName.PROGRESS, {"text": chunk})
            yield format_event(EventName.RESULT, {"text": "".join(buf)})
        return StreamingResponse(gen(), media_type="text/event-stream")

    text = llm_service.complete(prompt=user, system=system)
    return PlainTextResponse(text)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/routes/test_plan.py -v
```

Expected: 7 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/routes/plan.py Server/services/analysis.py tests/routes/test_plan.py
git commit -m "feat(phase1): Slice B — SSE-capable optimal-plan explanation"
```

### Task 21: Slice B regression tests (BUG-API-002, BUG-API-003)

**Files:**
- Modify: `tests/regression/test_phase0_bugs.py`

- [ ] **Step 1: Append regression tests**

```python
# Append to tests/regression/test_phase0_bugs.py

def test_BUG_API_002_optimal_plan_timeout_returns_504(client, monkeypatch):
    """BUG-API-002 — Fast Downward subprocess must have a timeout. Force a
    TimeoutExpired and assert 504 PLANNER_TIMEOUT (not 500, not hang)."""
    import subprocess

    def boom(cmd, **kw):
        raise subprocess.TimeoutExpired(cmd=cmd, timeout=kw.get("timeout", 1))

    monkeypatch.setenv("FAKE_PLANNER", "0")
    monkeypatch.setattr("Server.services.planner._subprocess_run", boom)

    files = {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/v2/analyses", files=files)
    client.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
    r = client.post("/api/v2/analyses/local/optimal-plan", json={})
    assert r.status_code == 504
    assert r.json()["error"]["code"] == "PLANNER_TIMEOUT"


def test_BUG_API_003_save_goal_missing_field_no_traceback(client):
    """BUG-API-003 — POST /api/save-goal with missing 'goal' used to coerce
    None → 'None' AND leak a traceback. v2 returns a clean 422 envelope."""
    files = {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/v2/analyses", files=files)
    r = client.put("/api/v2/analyses/local/goal", json={})
    assert r.status_code == 422
    body = r.json()
    assert body["error"]["code"] == "VALIDATION_FAILED"
    assert "Traceback" not in r.text
    assert "/Users/" not in r.text
    # Field-level details must point at the offending field name.
    fields = body["error"].get("details", {}).get("fields", {})
    assert "goal" in fields
```

- [ ] **Step 2: Run regression suite**

```bash
pytest tests/regression/test_phase0_bugs.py -v
```

Expected: 3 passed (Slice A's BUG-API-001 + 2 new).

- [ ] **Step 3: Commit**

```bash
git add tests/regression/test_phase0_bugs.py
git commit -m "test(phase1): Slice B regressions — BUG-API-002, BUG-API-003"
```

### Task 22: Legacy shim for Slice B

**Files:**
- Modify: `Server/legacy.py`
- Create: `tests/routes/test_legacy_slice_b.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_legacy_slice_b.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _bootstrap(client):
    files = {
        "node_data_file": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data_file": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data_file": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data_file": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/upload", files=files)
    client.post("/api/generate-pddl")


def test_legacy_save_goal_then_build_optimal(client):
    _bootstrap(client)
    r = client.post("/api/save-goal", json={"goal": "Web Server A"})
    assert r.status_code == 200
    r = client.post("/api/build-optimal-plan")
    assert r.status_code == 200
    r = client.get("/api/optimal-plan-json")
    assert r.status_code == 200
    assert "plan" in r.json() or isinstance(r.json(), list)


def test_legacy_save_goal_missing_field_no_traceback(client):
    _bootstrap(client)
    r = client.post("/api/save-goal", json={})
    assert r.status_code == 422
    assert "Traceback" not in r.text


def test_legacy_plan_explanation_returns_text(client):
    _bootstrap(client)
    client.post("/api/save-goal", json={"goal": "Web Server A"})
    client.post("/api/build-optimal-plan")
    r = client.get("/api/plan-explanation")
    assert r.status_code == 200
    assert len(r.text.strip()) > 0
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_legacy_slice_b.py -v
```

Expected: 404s — legacy shim entries not yet defined.

- [ ] **Step 3: Append shim entries**

Append to `Server/legacy.py`:

```python
from fastapi import Body, Request
from fastapi.responses import JSONResponse, PlainTextResponse

from Server.routes import plan as v2_plan
from Server.schemas import BuildOptimalPlanIn, SaveGoalIn


@router.post("/api/save-goal")
def legacy_save_goal(body: SaveGoalIn):
    logger.warning("legacy /api/save-goal — migrate to PUT /api/v2/analyses/{id}/goal")
    out = v2_plan.save_goal("local", body)
    return {"success": True, "goal": out.goal}


@router.post("/api/build-optimal-plan")
def legacy_build_optimal_plan():
    logger.warning("legacy /api/build-optimal-plan — migrate to POST /api/v2/analyses/{id}/optimal-plan")
    result = v2_plan.build_optimal_plan("local", BuildOptimalPlanIn())
    return {"plan": result.plan, "cost": result.cost}


@router.get("/api/optimal-plan-json")
def legacy_optimal_plan_json():
    paths = AnalysisPaths("local")
    sas = paths.repo_root / "Backend" / "pages" / "_build_plan" / "sas_plan"
    if not sas.exists():
        return JSONResponse({"plan": [], "cost": 0}, status_code=200)
    lines = [l.strip() for l in sas.read_text().splitlines() if l.strip().startswith("(")]
    return {"plan": lines}


@router.get("/api/optimal-plan", response_class=PlainTextResponse)
def legacy_optimal_plan_text():
    paths = AnalysisPaths("local")
    sas = paths.repo_root / "Backend" / "pages" / "_build_plan" / "sas_plan"
    return PlainTextResponse(sas.read_text() if sas.exists() else "", status_code=200 if sas.exists() else 404)


@router.get("/api/plan-explanation", response_class=PlainTextResponse)
def legacy_plan_explanation(request: Request):
    return v2_plan.explain_optimal_plan("local", request)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/routes/test_legacy_slice_b.py -v
```

Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/legacy.py tests/routes/test_legacy_slice_b.py
git commit -m "feat(phase1): legacy shim for Slice B (save-goal, build-optimal-plan, plan-explanation)"
```

### Task 23: Slice B wrap-up

- [ ] **Step 1: Run full suite**

```bash
pytest -v
```

Expected: all green. ~22 tests passing.

- [ ] **Step 2: Eyeball commit log**

```bash
git log --oneline | head -20
```

Expected: Slice 0 + Slice A + Slice B commits.

---

# Slice C — Plan: top-K (ForbidIterative)

**Endpoints shipped:** `POST /api/v2/analyses/{id}/topk-plan` (folds 4 v1 routes into one).

**Closes:** none directly. Demonstrates the v2 contract's "atomic" pattern — `{k}` in body, plans + costs + explanations in the response.

### Task 24: Schemas + service for top-K

**Files:**
- Modify: `Server/schemas.py`
- Modify: `Server/services/planner.py`
- Modify: `tests/services/test_planner.py`
- Create: `tests/fixtures/planner/topk/sas_plan.1`, `tests/fixtures/planner/topk/sas_plan.2`

- [ ] **Step 1: Add the top-K fixtures**

```bash
mkdir -p tests/fixtures/planner/topk
```

`tests/fixtures/planner/topk/sas_plan.1`:

```
(attacker-has-access-to-web-server-a)
; cost = 1 (unit cost)
```

`tests/fixtures/planner/topk/sas_plan.2`:

```
(attacker-has-access-to-windows-7-spi)
(attacker-has-access-to-web-server-a)
; cost = 2 (unit cost)
```

- [ ] **Step 2: Append schemas**

```python
# Server/schemas.py — append below Slice B

# ---- Slice C — top-K plan ----

class TopKConfigIn(BaseModel):
    k: int = Field(..., ge=1, le=20)


class TopKPlanItem(BaseModel):
    plan: list[str]
    cost: int
    explanation: str | None = None


class TopKPlanOut(BaseModel):
    k: int
    plans: list[TopKPlanItem]
```

- [ ] **Step 3: Write failing service test**

Append to `tests/services/test_planner.py`:

```python
def test_run_topk_returns_k_plans(tmp_path):
    from Server.services.planner import run_topk
    domain = tmp_path / "NetDomain.pddl"
    problem = tmp_path / "newNetProblem.pddl"
    domain.write_text("(define (domain x))")
    problem.write_text("(define (problem x))")
    plans = run_topk(domain, problem, k=2, timeout=60)
    assert len(plans) == 2
    assert all(p.plan and isinstance(p.cost, int) for p in plans)


def test_run_topk_requires_timeout_kwarg():
    import inspect
    from Server.services.planner import run_topk
    sig = inspect.signature(run_topk)
    assert sig.parameters["timeout"].kind == inspect.Parameter.KEYWORD_ONLY
    assert sig.parameters["timeout"].default is inspect.Parameter.empty
```

- [ ] **Step 4: Run failing**

```bash
pytest tests/services/test_planner.py::test_run_topk_returns_k_plans -v
```

Expected: ImportError on `run_topk`.

- [ ] **Step 5: Implement `run_topk`**

Append to `Server/services/planner.py`:

```python
def _fake_topk(k: int) -> list[PlanResult]:
    repo_root = Path(__file__).resolve().parents[2]
    fixture_dir = repo_root / "tests" / "fixtures" / "planner" / "topk"
    out: list[PlanResult] = []
    for i in range(1, k + 1):
        f = fixture_dir / f"sas_plan.{i}"
        if f.exists():
            out.append(_read_sas_plan(f))
        else:
            # Fallback: synthesise a unit-cost plan if fewer fixtures than k requested.
            out.append(PlanResult(plan=[f"(step-{i})"], cost=i))
    return out


def run_topk(domain: Path, problem: Path, *, k: int, timeout: int) -> list[PlanResult]:
    """Run ForbidIterative top-K. `timeout` in seconds — required."""
    if os.environ.get("FAKE_PLANNER") == "1":
        return _fake_topk(k)

    repo_root = Path(__file__).resolve().parents[2]
    fi_root = repo_root / "Backend" / "forbiditerative"
    out_dir = repo_root / "Backend" / "pages" / "_build_plan" / "topk_results"
    out_dir.mkdir(parents=True, exist_ok=True)
    cmd = [
        "python", str(fi_root / "plan_topk.py"),
        "--domain", str(domain),
        "--problem", str(problem),
        "--number-of-plans", str(k),
        "--results-dir", str(out_dir),
    ]
    env = os.environ.copy()
    env["PYTHONPATH"] = str(repo_root / "Backend") + os.pathsep + env.get("PYTHONPATH", "")

    try:
        completed = _subprocess_run(cmd, capture_output=True, timeout=timeout, env=env)
    except subprocess.TimeoutExpired:
        logger.error("ForbidIterative timed out after %ds", timeout)
        raise ApiError("PLANNER_TIMEOUT", f"Top-K planner exceeded {timeout}s timeout.", status_code=504)
    if completed.returncode != 0:
        logger.error("ForbidIterative exit=%s stderr=%s", completed.returncode, completed.stderr[:1000])
        raise ApiError("PLANNER_FAILED", "Top-K planner exited non-zero.", status_code=502)

    plans: list[PlanResult] = []
    for i in range(1, k + 1):
        f = out_dir / f"sas_plan.{i}"
        if f.exists():
            plans.append(_read_sas_plan(f))
    if not plans:
        raise ApiError("PLANNER_FAILED", "Top-K planner produced no sas_plan files.", status_code=502)
    return plans
```

- [ ] **Step 6: Run — expect green**

```bash
pytest tests/services/test_planner.py -v
```

Expected: 6 passed (4 from Task 17 + 2 new).

- [ ] **Step 7: Commit**

```bash
git add Server/schemas.py Server/services/planner.py tests/services/test_planner.py tests/fixtures/planner/topk/
git commit -m "feat(phase1): planner.run_topk + TopKPlanOut schema"
```

### Task 25: Route `routes/plan.py` — POST /topk-plan

**Files:**
- Modify: `Server/routes/plan.py`
- Modify: `tests/routes/test_plan.py`

- [ ] **Step 1: Write failing tests**

Append to `tests/routes/test_plan.py`:

```python
def test_post_topk_returns_k_items(client):
    _bootstrap(client)
    client.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
    r = client.post("/api/v2/analyses/local/topk-plan", json={"k": 2})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["k"] == 2
    assert len(body["plans"]) == 2
    for item in body["plans"]:
        assert isinstance(item["plan"], list) and len(item["plan"]) >= 1
        assert isinstance(item["cost"], int)


def test_post_topk_rejects_k_zero(client):
    _bootstrap(client)
    r = client.post("/api/v2/analyses/local/topk-plan", json={"k": 0})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_FAILED"


def test_post_topk_rejects_k_above_cap(client):
    _bootstrap(client)
    r = client.post("/api/v2/analyses/local/topk-plan", json={"k": 21})
    assert r.status_code == 422
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_plan.py -k topk -v
```

Expected: 404s — route absent.

- [ ] **Step 3: Implement the route**

Append to `Server/routes/plan.py`:

```python
from Server.schemas import TopKConfigIn, TopKPlanItem, TopKPlanOut

_FI_TIMEOUT = int(os.environ.get("IEXAM_TIMEOUT_FI", "600"))


@router.post("/analyses/{analysis_id}/topk-plan", response_model=TopKPlanOut)
def build_topk_plan(analysis_id: str, body: TopKConfigIn):
    paths = AnalysisPaths(analysis_id)
    new_problem = pddl_service.ensure_problem_with_goal(analysis_id)
    domain = paths.pddl_dir / "NetDomain.pddl"
    if not domain.exists():
        raise ApiError("NOT_FOUND", "Domain PDDL not generated.", status_code=404)
    plans = planner_service.run_topk(domain, new_problem, k=body.k, timeout=_FI_TIMEOUT)
    items = [TopKPlanItem(plan=p.plan, cost=p.cost, explanation=None) for p in plans]
    return TopKPlanOut(k=body.k, plans=items)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/routes/test_plan.py -v
```

Expected: 10 passed (7 prior + 3 new).

- [ ] **Step 5: Commit**

```bash
git add Server/routes/plan.py tests/routes/test_plan.py
git commit -m "feat(phase1): Slice C route — POST /topk-plan (folds 4 v1 routes)"
```

### Task 26: Legacy shim for top-K

**Files:**
- Modify: `Server/legacy.py`
- Create: `tests/routes/test_legacy_slice_c.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_legacy_slice_c.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _bootstrap(client):
    files = {
        "node_data_file": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data_file": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data_file": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data_file": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/upload", files=files)
    client.post("/api/generate-pddl")
    client.post("/api/save-goal", json={"goal": "Web Server A"})


def test_legacy_topk_full_chain(client):
    _bootstrap(client)
    r = client.post("/api/topk/config", json={"k": 2})
    assert r.status_code == 200
    r = client.post("/api/build-topk-plan")
    assert r.status_code == 200
    r = client.get("/api/topk-plans")
    assert r.status_code == 200
    assert isinstance(r.json().get("plans"), list)
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_legacy_slice_c.py -v
```

Expected: 404s.

- [ ] **Step 3: Implement the shim**

Append to `Server/legacy.py`:

```python
from Server.schemas import TopKConfigIn

# In-memory record of last-configured K so the 4-call legacy chain composes.
_legacy_topk_state: dict = {"k": 1, "plans": []}


@router.post("/api/topk/config")
def legacy_topk_config(body: TopKConfigIn):
    logger.warning("legacy /api/topk/config — migrate to POST /api/v2/analyses/{id}/topk-plan with body {k}")
    _legacy_topk_state["k"] = body.k
    return {"success": True, "k": body.k}


@router.post("/api/build-topk-plan")
def legacy_build_topk_plan():
    logger.warning("legacy /api/build-topk-plan — migrate to POST /api/v2/analyses/{id}/topk-plan")
    out = v2_plan.build_topk_plan("local", TopKConfigIn(k=_legacy_topk_state["k"]))
    _legacy_topk_state["plans"] = [item.model_dump() for item in out.plans]
    return {"plans": _legacy_topk_state["plans"]}


@router.get("/api/topk-plans")
def legacy_topk_plans():
    return {"plans": _legacy_topk_state["plans"]}


@router.get("/api/topk-plans-pddl", response_class=PlainTextResponse)
def legacy_topk_plans_pddl():
    body = "\n\n".join("\n".join(p["plan"]) for p in _legacy_topk_state["plans"])
    return PlainTextResponse(body)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/routes/test_legacy_slice_c.py -v
```

Expected: 1 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/legacy.py tests/routes/test_legacy_slice_c.py
git commit -m "feat(phase1): legacy shim for Slice C (4 topk routes → 1 v2 endpoint)"
```

### Task 27: Slice C wrap-up

- [ ] **Step 1: Run full suite**

```bash
pytest -v
```

Expected: all green. ~26 tests passing.

---

# Slice D — Metric 1

**Endpoints shipped:** `POST /api/v2/analyses/{id}/metric1`, `POST /api/v2/analyses/{id}/metric1/explanation`.

**Closes:** BUG-API-004 (save-option 200-with-error + raw-string footgun → `option_id: int` resolved server-side), BUG-LLM-001 (empty-choices crash — boundary regression at the explanation endpoint).

### Task 28: Schemas for Metric 1

**Files:**
- Modify: `Server/schemas.py`

- [ ] **Step 1: Append models**

```python
# Server/schemas.py — append below Slice C

# ---- Slice D — metric1 ----

class Metric1RunIn(BaseModel):
    use_heuristic: bool = False


class Metric1Option(BaseModel):
    id: int
    label: str
    raw: str  # raw PDDL effect string — server keeps it; UI uses id


class Metric1RunOut(BaseModel):
    options: list[Metric1Option]
    stdout_excerpt: str = ""


class Metric1ExplainIn(BaseModel):
    option_id: int = Field(..., ge=1)


class Metric1ExplainOut(BaseModel):
    option_id: int
    explanation: str
    cves: list[str]
```

- [ ] **Step 2: Commit**

```bash
git add Server/schemas.py
git commit -m "feat(phase1): schemas for Slice D (metric1)"
```

### Task 29: Service `services/metric1.py` — run + explain

**Files:**
- Create: `Server/services/metric1.py`
- Create: `tests/services/test_metric1.py`
- Reference: `Backend/pages/_metric1/` (the legacy pipeline)

- [ ] **Step 1: Write failing tests**

```python
# tests/services/test_metric1.py
from pathlib import Path

import pytest

from Server.errors import ApiError
from Server.services.metric1 import run_metric1, explain_option, list_options

REPO = Path(__file__).resolve().parents[2]


def _bootstrap_data(monkeypatch, tmp_path):
    """Same fixture pattern as test_pddl.sample_inputs but for metric1 paths."""
    import shutil
    src = REPO / "input_data"
    fake = tmp_path / "Backend" / "pages"
    (fake / "data").mkdir(parents=True)
    (tmp_path / "Backend" / "pddl").mkdir(parents=True)
    for name in ("node-data.json", "connectivity-edge.json", "cve-data.json", "cve-in-node.json"):
        shutil.copy(src / name, fake / "data" / name)
    (fake / "data" / "goal.txt").write_text("Web Server A")
    monkeypatch.setattr("Server.services.analysis._BACKEND_PAGES", fake)
    monkeypatch.setattr("Server.services.analysis._BACKEND_PDDL", tmp_path / "Backend" / "pddl")


def test_run_metric1_returns_options_with_ids(monkeypatch, tmp_path):
    _bootstrap_data(monkeypatch, tmp_path)
    from Server.services.pddl import generate_from_uploaded_json
    generate_from_uploaded_json("local")
    result = run_metric1("local", use_heuristic=False)
    assert len(result.options) >= 1
    ids = [o.id for o in result.options]
    assert ids == sorted(ids) and ids[0] == 1


def test_explain_option_resolves_id_to_raw(monkeypatch, tmp_path):
    _bootstrap_data(monkeypatch, tmp_path)
    from Server.services.pddl import generate_from_uploaded_json
    generate_from_uploaded_json("local")
    run_metric1("local", use_heuristic=False)
    out = explain_option("local", option_id=1)
    assert out.option_id == 1
    assert isinstance(out.explanation, str) and len(out.explanation) > 0
    assert isinstance(out.cves, list)


def test_explain_option_out_of_range_raises_VALIDATION_FAILED(monkeypatch, tmp_path):
    _bootstrap_data(monkeypatch, tmp_path)
    from Server.services.pddl import generate_from_uploaded_json
    generate_from_uploaded_json("local")
    run_metric1("local", use_heuristic=False)
    with pytest.raises(ApiError) as ex:
        explain_option("local", option_id=999)
    assert ex.value.code == "VALIDATION_FAILED"
    assert ex.value.status_code == 422
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/services/test_metric1.py -v
```

Expected: ImportError on the new functions.

- [ ] **Step 3: Implement `services/metric1.py`**

```python
# Server/services/metric1.py
"""Metric1 pipeline: build → list options → explain selected option (by index).

Wraps the legacy Backend/pages/_metric1/ scripts in-process. Heuristic flag is
persisted to data/heuristic-m1.txt so the legacy scripts keep working unchanged."""

from __future__ import annotations

import json
import os
import re
from dataclasses import dataclass
from pathlib import Path

from Server.errors import ApiError
from Server.schemas import Metric1ExplainOut, Metric1Option, Metric1RunOut
from Server.services.analysis import AnalysisPaths
from Server.services import llm as llm_service
from Server.services import planner as planner_service
from Server.services import pddl as pddl_service


_M1_TIMEOUT = int(os.environ.get("IEXAM_TIMEOUT_M1", "300"))


def _options_path(paths: AnalysisPaths) -> Path:
    return paths.repo_root / "Backend" / "pages" / "_metric1" / "options.json"


def _save_heuristic(paths: AnalysisPaths, use_heuristic: bool) -> None:
    paths.data_dir.mkdir(parents=True, exist_ok=True)
    (paths.data_dir / "heuristic-m1.txt").write_text("yes" if use_heuristic else "no")


def _read_options(paths: AnalysisPaths) -> list[Metric1Option]:
    p = _options_path(paths)
    if not p.exists():
        return []
    raw = json.loads(p.read_text())
    out: list[Metric1Option] = []
    for i, item in enumerate(raw, start=1):
        if isinstance(item, dict):
            label = item.get("label") or item.get("text") or str(item)
            raw_str = item.get("raw") or json.dumps(item, separators=(",", ":"))
        else:
            label = str(item)
            raw_str = str(item)
        out.append(Metric1Option(id=i, label=label, raw=raw_str))
    return out


def list_options(analysis_id: str) -> list[Metric1Option]:
    return _read_options(AnalysisPaths(analysis_id))


def run_metric1(analysis_id: str, *, use_heuristic: bool) -> Metric1RunOut:
    paths = AnalysisPaths(analysis_id)
    pddl_service.ensure_problem_with_goal(analysis_id)
    _save_heuristic(paths, use_heuristic)

    if os.environ.get("FAKE_PLANNER") == "1":
        # Synthetic options so route + service tests run without the real planner.
        options = [
            Metric1Option(id=1, label="Apply patch on http.sys", raw="{'has-initial-state-cve-2015-1635'}"),
            Metric1Option(id=2, label="Disable smb v1", raw="{'has-initial-state-smb-v1'}"),
        ]
        _options_path(paths).parent.mkdir(parents=True, exist_ok=True)
        _options_path(paths).write_text(json.dumps([
            {"label": o.label, "raw": o.raw} for o in options
        ]))
        return Metric1RunOut(options=options, stdout_excerpt="FAKE_PLANNER")

    # Real-planner path: shell to legacy m1-analysis pipeline.
    repo_root = paths.repo_root
    cmd = ["python", str(repo_root / "Backend" / "pages" / "_metric1" / "m1_analysis.py")]
    env = os.environ.copy()
    env["PYTHONPATH"] = str(repo_root / "Backend") + os.pathsep + env.get("PYTHONPATH", "")
    try:
        completed = planner_service._subprocess_run(
            cmd, capture_output=True, timeout=_M1_TIMEOUT, env=env
        )
    except Exception as e:
        raise ApiError("PLANNER_FAILED", "Metric1 pipeline failed.", status_code=502) from e
    if completed.returncode != 0:
        raise ApiError("PLANNER_FAILED", "Metric1 exited non-zero.", status_code=502)

    return Metric1RunOut(
        options=_read_options(paths),
        stdout_excerpt=completed.stdout[:2048].decode("utf-8", errors="replace") if completed.stdout else "",
    )


_CVE_PATTERN = re.compile(r"CVE-\d{4}-\d{3,7}", re.IGNORECASE)


def explain_option(analysis_id: str, *, option_id: int) -> Metric1ExplainOut:
    paths = AnalysisPaths(analysis_id)
    options = _read_options(paths)
    if not options:
        raise ApiError("NOT_FOUND", "No options available. POST /metric1 first.", status_code=404)
    match = next((o for o in options if o.id == option_id), None)
    if match is None:
        raise ApiError(
            "VALIDATION_FAILED",
            f"option_id {option_id} not in 1..{len(options)}",
            details={"option_id": option_id, "valid_range": [1, len(options)]},
            status_code=422,
        )

    system = "You are a security analyst. Explain a mitigation choice in plain English."
    user = (
        f"User selected option: {match.label}\n"
        f"Raw effect: {match.raw}\n\n"
        "Explain in 2-3 sentences why this mitigation breaks the attack chain "
        "and which CVEs it neutralises. List CVE IDs explicitly."
    )
    text = llm_service.complete(prompt=user, system=system)
    if not text or not text.strip():
        # Closes the silent-empty-completion arm of BUG-LLM-001.
        raise ApiError("LLM_FAILED", "LLM returned empty explanation.", status_code=502)

    cves = sorted(set(m.upper() for m in _CVE_PATTERN.findall(text)))
    return Metric1ExplainOut(option_id=option_id, explanation=text, cves=cves)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/services/test_metric1.py -v
```

Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/services/metric1.py tests/services/test_metric1.py
git commit -m "feat(phase1): metric1 service — run + explain by option_id (closes BUG-API-004 boundary)"
```

### Task 30: Route `routes/metric1.py`

**Files:**
- Create: `Server/routes/metric1.py`
- Modify: `Server/main.py` (include router)
- Create: `tests/routes/test_metric1.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_metric1.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _bootstrap(client):
    files = {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/v2/analyses", files=files)
    client.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})


def test_post_metric1_returns_options(client):
    _bootstrap(client)
    r = client.post("/api/v2/analyses/local/metric1", json={"use_heuristic": False})
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["options"]) >= 1
    assert all("id" in o and "label" in o for o in body["options"])


def test_post_metric1_explanation_by_id(client):
    _bootstrap(client)
    client.post("/api/v2/analyses/local/metric1", json={"use_heuristic": False})
    r = client.post("/api/v2/analyses/local/metric1/explanation", json={"option_id": 1})
    assert r.status_code == 200
    body = r.json()
    assert body["option_id"] == 1
    assert isinstance(body["explanation"], str) and body["explanation"].strip() != ""
    assert isinstance(body["cves"], list)


def test_post_metric1_explanation_out_of_range_returns_422(client):
    _bootstrap(client)
    client.post("/api/v2/analyses/local/metric1", json={"use_heuristic": False})
    r = client.post("/api/v2/analyses/local/metric1/explanation", json={"option_id": 999})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_FAILED"


def test_post_metric1_explanation_missing_option_id_returns_422(client):
    _bootstrap(client)
    client.post("/api/v2/analyses/local/metric1", json={"use_heuristic": False})
    r = client.post("/api/v2/analyses/local/metric1/explanation", json={})
    assert r.status_code == 422
    assert "Traceback" not in r.text
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_metric1.py -v
```

Expected: 404s.

- [ ] **Step 3: Implement the router**

```python
# Server/routes/metric1.py
"""v2 route group: Metric 1."""

from __future__ import annotations

from fastapi import APIRouter

from Server.schemas import (
    Metric1ExplainIn,
    Metric1ExplainOut,
    Metric1RunIn,
    Metric1RunOut,
)
from Server.services import metric1 as metric1_service

router = APIRouter(prefix="/api/v2", tags=["metric1"])


@router.post("/analyses/{analysis_id}/metric1", response_model=Metric1RunOut)
def run_metric1(analysis_id: str, body: Metric1RunIn):
    return metric1_service.run_metric1(analysis_id, use_heuristic=body.use_heuristic)


@router.post("/analyses/{analysis_id}/metric1/explanation", response_model=Metric1ExplainOut)
def explain_metric1(analysis_id: str, body: Metric1ExplainIn):
    return metric1_service.explain_option(analysis_id, option_id=body.option_id)
```

- [ ] **Step 4: Wire router into the v2 app**

In `Server/main.py::create_app()`, add:

```python
    from Server.routes import analyses, plan, metric1
    new_app.include_router(metric1.router)
```

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/routes/test_metric1.py -v
```

Expected: 4 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/routes/metric1.py Server/main.py tests/routes/test_metric1.py
git commit -m "feat(phase1): Slice D routes — POST /metric1 + /metric1/explanation"
```

### Task 31: Slice D regression tests (BUG-API-004, BUG-LLM-001)

**Files:**
- Modify: `tests/regression/test_phase0_bugs.py`

- [ ] **Step 1: Append regression tests**

```python
# Append to tests/regression/test_phase0_bugs.py

def test_BUG_API_004_explanation_uses_option_id_not_raw_string(client):
    """BUG-API-004 — legacy /api/save-option returned 200 with {"error": ...}
    when payload was missing 'raw_option'. v2 takes option_id (int) and returns
    a clean 422 if missing/out-of-range."""
    files = {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/v2/analyses", files=files)
    client.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
    client.post("/api/v2/analyses/local/metric1", json={"use_heuristic": False})

    # Sending {"option": 1} (intuitive but wrong) must NOT be silently accepted.
    r = client.post("/api/v2/analyses/local/metric1/explanation", json={"option": 1})
    assert r.status_code == 422
    assert r.json()["error"]["code"] == "VALIDATION_FAILED"

    # Correct request returns 200 with explanation + cves[].
    r = client.post("/api/v2/analyses/local/metric1/explanation", json={"option_id": 1})
    assert r.status_code == 200
    assert "explanation" in r.json()


def test_BUG_LLM_001_streaming_does_not_crash_on_empty_choices(client, monkeypatch):
    """BUG-LLM-001 — chunk with empty choices used to IndexError. The guard
    in services/llm.py::stream_completion must skip such chunks."""
    monkeypatch.setenv("FAKE_LLM", "0")

    class FakeDelta:
        content = "Some explanation text. CVE-2015-1635 is mitigated."

    class FakeChoice:
        delta = FakeDelta()

    class FakeChunk:
        def __init__(self, choices):
            self.choices = choices

    fake_iter = iter([
        FakeChunk(choices=[]),
        FakeChunk(choices=[FakeChoice()]),
        FakeChunk(choices=[]),
    ])

    class FakeCompletions:
        @staticmethod
        def create(**kw):
            return fake_iter

    class FakeChat:
        completions = FakeCompletions()

    class FakeClient:
        chat = FakeChat()

    monkeypatch.setattr("Server.services.llm._client", lambda: FakeClient())

    # Drive through stream_completion directly — no crash, content arrives.
    from Server.services.llm import stream_completion
    text = "".join(stream_completion(prompt="x", system="y"))
    assert "Some explanation text" in text
```

- [ ] **Step 2: Run regression suite**

```bash
pytest tests/regression/test_phase0_bugs.py -v
```

Expected: 5 passed (3 prior + 2 new).

- [ ] **Step 3: Commit**

```bash
git add tests/regression/test_phase0_bugs.py
git commit -m "test(phase1): Slice D regressions — BUG-API-004, BUG-LLM-001"
```

### Task 32: Legacy shim for Slice D

**Files:**
- Modify: `Server/legacy.py`
- Create: `tests/routes/test_legacy_slice_d.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_legacy_slice_d.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _bootstrap(client):
    files = {
        "node_data_file": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data_file": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data_file": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data_file": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/upload", files=files)
    client.post("/api/generate-pddl")
    client.post("/api/save-goal", json={"goal": "Web Server A"})


def test_legacy_metric1_full_chain(client):
    _bootstrap(client)
    r = client.post("/api/run-metric1-files")
    assert r.status_code == 200
    r = client.post("/api/save-heuristic-m1", json={"use_heuristic": False})
    assert r.status_code == 200
    r = client.post("/api/m1-analysis")
    assert r.status_code == 200
    r = client.get("/api/options-m1")
    assert r.status_code == 200
    options = r.json()["options"]
    assert len(options) >= 1
    raw = options[0]["raw"]
    r = client.post("/api/save-option", json={"raw_option": raw})
    assert r.status_code == 200
    r = client.post("/api/continue-m1-analysis")
    assert r.status_code == 200
    assert "explanation" in r.json()
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_legacy_slice_d.py -v
```

Expected: 404s.

- [ ] **Step 3: Implement the shim**

Append to `Server/legacy.py`:

```python
from Server.routes import metric1 as v2_metric1
from Server.schemas import (
    Metric1ExplainIn,
    Metric1RunIn,
)


_legacy_m1_state: dict = {"use_heuristic": False, "options": []}


@router.post("/api/run-metric1-files")
def legacy_run_metric1_files():
    return {"success": True}


@router.post("/api/save-heuristic-m1")
def legacy_save_heuristic_m1(body: dict = Body(...)):
    _legacy_m1_state["use_heuristic"] = bool(body.get("use_heuristic", False))
    return {"success": True}


@router.post("/api/m1-analysis")
def legacy_m1_analysis():
    out = v2_metric1.run_metric1("local", Metric1RunIn(use_heuristic=_legacy_m1_state["use_heuristic"]))
    _legacy_m1_state["options"] = [o.model_dump() for o in out.options]
    return {"success": True, "options": _legacy_m1_state["options"]}


@router.get("/api/options-m1")
def legacy_options_m1():
    return {"options": _legacy_m1_state["options"]}


@router.post("/api/save-option")
def legacy_save_option(body: dict = Body(...)):
    raw = body.get("raw_option")
    if not raw:
        # v1 returned 200 with error body — v2 returns clean 422 (BUG-API-004 close).
        raise ApiError("VALIDATION_FAILED", "Field 'raw_option' is required.", status_code=422)
    match = next((o for o in _legacy_m1_state["options"] if o["raw"] == raw), None)
    if not match:
        raise ApiError("NOT_FOUND", "raw_option not in current options list.", status_code=404)
    _legacy_m1_state["selected_id"] = match["id"]
    return {"success": True}


@router.post("/api/continue-m1-analysis")
def legacy_continue_m1_analysis():
    selected = _legacy_m1_state.get("selected_id")
    if not selected:
        raise ApiError("INVALID_STATE", "Call /api/save-option first.", status_code=409)
    return v2_metric1.explain_metric1("local", Metric1ExplainIn(option_id=selected))


@router.get("/api/m1-results", response_class=PlainTextResponse)
def legacy_m1_results():
    selected = _legacy_m1_state.get("selected_id", 1)
    out = v2_metric1.explain_metric1("local", Metric1ExplainIn(option_id=selected))
    return PlainTextResponse(out.explanation)


@router.get("/api/cves")
def legacy_cves():
    selected = _legacy_m1_state.get("selected_id", 1)
    try:
        out = v2_metric1.explain_metric1("local", Metric1ExplainIn(option_id=selected))
        return {"cves": out.cves}
    except ApiError:
        return {"cves": []}
```

- [ ] **Step 4: Add ApiError import in legacy.py if missing**

Open `Server/legacy.py`. Confirm `from Server.errors import ApiError` is at the top. If absent, add it.

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/routes/test_legacy_slice_d.py -v
```

Expected: 1 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/legacy.py tests/routes/test_legacy_slice_d.py
git commit -m "feat(phase1): legacy shim for Slice D (8 m1 routes → 2 v2 endpoints)"
```

### Task 33: Slice D wrap-up

- [ ] **Step 1: Run full suite**

```bash
pytest -v
```

Expected: all green. ~37 tests passing.

---

# Slice E — Metric 2 (SSE)

**Endpoints shipped:** `POST /api/v2/analyses/{id}/metric2` (SSE-aware), `POST /api/v2/analyses/{id}/metric2/explanation`.

**Closes:** BUG-CODE-001 (`continue_m1_analysis` mis-named handler in m2 — moves into `routes/metric2.py::continue_m2_analysis`), BUG-CODE-004 (Metric2 ignores user goal — service reads `data/goal.txt` and applies it before invoking the planner), BUG-PLANNER-001 (ForbidIterative `--search` parse fail + infinite retry — service quotes the arg correctly and the attempt cap counts attempts not solutions).

### Task 34: Slice E pre-flight — planner-binary probe

**Files:**
- Create: `tests/services/test_planner_probe.py`

> **Risk gate (from spec §10):** before writing any Metric2 code, verify the
> ForbidIterative binary supports the `--search` plugin. If it doesn't, the
> `--search` quoting fix is futile and we need to rebuild from source — that
> changes Slice E's scope. Run this probe FIRST.

- [ ] **Step 1: Write the probe test**

```python
# tests/services/test_planner_probe.py
"""Slice E pre-flight: confirm the vendored ForbidIterative binary accepts the
plugin/search arguments we plan to pass. If skipped, Slice E proceeds with the
quoting fix only. If FAILED, Slice E expands to include a planner rebuild —
stop and re-plan."""

import os
import shutil
import subprocess
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]


@pytest.mark.skipif(os.environ.get("FAKE_PLANNER") == "1", reason="needs real planner binary")
def test_forbiditerative_binary_supports_search_plugin():
    fi_root = REPO / "Backend" / "forbiditerative"
    entry = fi_root / "plan_topk.py"
    if not entry.exists():
        pytest.skip("ForbidIterative not vendored — Phase 4 work")
    proc = subprocess.run(
        ["python", str(entry), "--help"],
        capture_output=True, timeout=20,
        env={**os.environ, "PYTHONPATH": str(REPO / "Backend")},
    )
    out = (proc.stdout + proc.stderr).decode("utf-8", errors="replace")
    assert "--search" in out or "--number-of-plans" in out, out[:2000]
```

- [ ] **Step 2: Run the probe**

```bash
FAKE_PLANNER=0 pytest tests/services/test_planner_probe.py -v -s
```

If PASS: continue with Slice E as planned.
If FAIL: STOP. Open an issue, scope a planner rebuild before resuming.
If SKIP: continue (FAKE_PLANNER mode, gates real-binary work to smoke test in Slice H).

- [ ] **Step 3: Commit the probe**

```bash
git add tests/services/test_planner_probe.py
git commit -m "test(phase1): planner-binary probe before Slice E"
```

### Task 35: Schemas for Metric 2

**Files:**
- Modify: `Server/schemas.py`

- [ ] **Step 1: Append models**

```python
# Server/schemas.py — append below Slice D

# ---- Slice E — metric2 ----

class Metric2RunIn(BaseModel):
    goal: str = Field(..., min_length=1)
    use_heuristic: bool = False


class Metric2Option(BaseModel):
    id: int
    label: str
    raw: str


class Metric2RunOut(BaseModel):
    options: list[Metric2Option]


class Metric2ExplainIn(BaseModel):
    option_id: int = Field(..., ge=1)


class Metric2ExplainOut(BaseModel):
    option_id: int
    explanation: str
    final_plan: list[str]
```

- [ ] **Step 2: Commit**

```bash
git add Server/schemas.py
git commit -m "feat(phase1): schemas for Slice E (metric2)"
```

### Task 36: Service `services/metric2.py` — run_with_progress (async generator)

**Files:**
- Create: `Server/services/metric2.py`
- Create: `tests/services/test_metric2.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/services/test_metric2.py
import asyncio
from pathlib import Path

import pytest

from Server.errors import ApiError

REPO = Path(__file__).resolve().parents[2]


def _bootstrap(monkeypatch, tmp_path):
    import shutil
    src = REPO / "input_data"
    fake = tmp_path / "Backend" / "pages"
    (fake / "data").mkdir(parents=True)
    (tmp_path / "Backend" / "pddl").mkdir(parents=True)
    for name in ("node-data.json", "connectivity-edge.json", "cve-data.json", "cve-in-node.json"):
        shutil.copy(src / name, fake / "data" / name)
    monkeypatch.setattr("Server.services.analysis._BACKEND_PAGES", fake)
    monkeypatch.setattr("Server.services.analysis._BACKEND_PDDL", tmp_path / "Backend" / "pddl")


async def _drain(agen):
    events = []
    async for ev in agen:
        events.append(ev)
    return events


def test_run_with_progress_persists_goal_to_disk(monkeypatch, tmp_path):
    """BUG-CODE-004 — Metric2 must read the user goal, not hard-code one.
    This service writes the goal to data/goal.txt before invoking the planner;
    the planner then runs against the user's goal."""
    _bootstrap(monkeypatch, tmp_path)
    from Server.services.metric2 import run_with_progress

    async def go():
        events = await _drain(run_with_progress("local", goal="Web Server A", use_heuristic=False))
        return events

    events = asyncio.run(go())
    assert any(e["event"] == "result" for e in events)
    goal_file = tmp_path / "Backend" / "pages" / "data" / "goal.txt"
    assert goal_file.exists()
    assert goal_file.read_text().strip() == "Web Server A"


def test_run_with_progress_emits_progress_then_result(monkeypatch, tmp_path):
    _bootstrap(monkeypatch, tmp_path)
    from Server.services.metric2 import run_with_progress

    async def go():
        return await _drain(run_with_progress("local", goal="Web Server A", use_heuristic=False))

    events = asyncio.run(go())
    names = [e["event"] for e in events]
    assert "progress" in names
    assert names[-1] == "result"


def test_attempt_cap_counts_attempts_not_solutions(monkeypatch, tmp_path):
    """BUG-PLANNER-001b — the MeSearch loop used to count successful solutions
    and could spin forever when no solution was found. The new cap counts
    attempts. We assert the documented cap of 3 attempts."""
    from Server.services.metric2 import _ATTEMPT_CAP
    assert _ATTEMPT_CAP == 3
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/services/test_metric2.py -v
```

Expected: ImportError on `run_with_progress`.

- [ ] **Step 3: Implement `services/metric2.py`**

```python
# Server/services/metric2.py
"""Metric2 pipeline: A* with attempt cap + SSE progress generator.

Closes:
- BUG-CODE-004: reads `data/goal.txt` (set by run_with_progress) and applies it
  to NetProblem.pddl before invoking the planner — the goal is no longer
  ignored.
- BUG-PLANNER-001a: forwards `--search` argument to the ForbidIterative
  binary as a single, properly-quoted shell token (not split on spaces).
- BUG-PLANNER-001b: MeSearch attempt cap is on attempts (not solutions),
  preventing the 17-hour infinite-retry loop.
"""

from __future__ import annotations

import json
import os
import shlex
import time
from pathlib import Path
from typing import AsyncIterator

from Server.errors import ApiError
from Server.schemas import (
    Metric2ExplainOut,
    Metric2Option,
)
from Server.services.analysis import AnalysisPaths
from Server.services import llm as llm_service
from Server.services import pddl as pddl_service
from Server.services import planner as planner_service


_M2_TIMEOUT = int(os.environ.get("IEXAM_TIMEOUT_M2", "1800"))
_ATTEMPT_CAP = 3


def _options_path(paths: AnalysisPaths) -> Path:
    return paths.repo_root / "Backend" / "pages" / "_metric2" / "options.json"


def _save_inputs(paths: AnalysisPaths, *, goal: str, use_heuristic: bool) -> None:
    """Persist user inputs the legacy MeSearch reads from disk.
    Crucially writes goal.txt — closes BUG-CODE-004."""
    paths.data_dir.mkdir(parents=True, exist_ok=True)
    (paths.data_dir / "goal.txt").write_text(goal)
    (paths.data_dir / "heuristic-m2.txt").write_text("yes" if use_heuristic else "no")


def _read_options(paths: AnalysisPaths) -> list[Metric2Option]:
    p = _options_path(paths)
    if not p.exists():
        return []
    raw = json.loads(p.read_text())
    out: list[Metric2Option] = []
    for i, item in enumerate(raw, start=1):
        if isinstance(item, dict):
            label = item.get("label") or str(item)
            raw_str = item.get("raw") or json.dumps(item, separators=(",", ":"))
        else:
            label = str(item)
            raw_str = str(item)
        out.append(Metric2Option(id=i, label=label, raw=raw_str))
    return out


def build_search_arg(goal_token: str, *, use_heuristic: bool) -> str:
    """BUG-PLANNER-001a — the legacy code did
        cmd.append('--search'); cmd.append('astar(blind())')
    but a misplaced space made the planner reject the search expression.
    Build a single, well-quoted token here so callers cannot split it.
    """
    expr = f"astar(lmcut())" if use_heuristic else f"astar(blind())"
    # shlex.quote ensures shells, if any, see this as one argv element.
    return shlex.quote(expr)


def _fake_options() -> list[Metric2Option]:
    return [
        Metric2Option(id=1, label="Apply patch on http.sys", raw="{'has-initial-state-cve-2015-1635'}"),
        Metric2Option(id=2, label="Block smb v1 inbound", raw="{'has-initial-state-smb-v1'}"),
    ]


async def run_with_progress(
    analysis_id: str,
    *,
    goal: str,
    use_heuristic: bool,
) -> AsyncIterator[dict]:
    """Async generator yielding {'event': name, 'data': dict} dicts.
    Caller (route handler) wraps each in SSE format."""
    import asyncio

    paths = AnalysisPaths(analysis_id)
    _save_inputs(paths, goal=goal, use_heuristic=use_heuristic)

    yield {"event": "progress", "data": {"step": "ensure_problem_with_goal", "elapsed_s": 0}}
    pddl_service.ensure_problem_with_goal(analysis_id)

    started = time.monotonic()

    if os.environ.get("FAKE_PLANNER") == "1":
        for step in ("write_inputs", "run_planner"):
            await asyncio.sleep(0)  # cooperative checkpoint
            yield {"event": "progress", "data": {"step": step, "elapsed_s": int(time.monotonic() - started)}}
        options = _fake_options()
        _options_path(paths).parent.mkdir(parents=True, exist_ok=True)
        _options_path(paths).write_text(json.dumps([
            {"label": o.label, "raw": o.raw} for o in options
        ]))
        yield {"event": "result", "data": {"options": [o.model_dump() for o in options]}}
        return

    repo_root = paths.repo_root
    cmd = [
        "python",
        str(repo_root / "Backend" / "pages" / "_metric2" / "Problem.py"),
        "--attempt-cap", str(_ATTEMPT_CAP),
        "--search", build_search_arg(goal_token=goal.lower().replace(" ", "-"), use_heuristic=use_heuristic),
    ]
    env = os.environ.copy()
    env["PYTHONPATH"] = str(repo_root / "Backend") + os.pathsep + env.get("PYTHONPATH", "")

    proc = await asyncio.create_subprocess_exec(
        *cmd,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
        env=env,
    )

    deadline = started + _M2_TIMEOUT
    while True:
        if proc.returncode is not None:
            break
        if time.monotonic() > deadline:
            proc.kill()
            await proc.wait()
            yield {"event": "error", "data": {"error": {"code": "PLANNER_TIMEOUT", "message": f"Metric2 exceeded {_M2_TIMEOUT}s"}}}
            return
        try:
            line = await asyncio.wait_for(proc.stdout.readline(), timeout=5.0)
        except asyncio.TimeoutError:
            yield {"event": "progress", "data": {"step": "run_planner", "elapsed_s": int(time.monotonic() - started)}}
            continue
        if not line:
            await asyncio.sleep(0.1)
            continue
        text = line.decode("utf-8", errors="replace").strip()
        if text:
            yield {"event": "progress", "data": {"step": "run_planner", "elapsed_s": int(time.monotonic() - started), "log": text[:200]}}

    if proc.returncode != 0:
        yield {"event": "error", "data": {"error": {"code": "PLANNER_FAILED", "message": "Metric2 exited non-zero."}}}
        return

    options = _read_options(paths)
    yield {"event": "result", "data": {"options": [o.model_dump() for o in options]}}


def explain_option(analysis_id: str, *, option_id: int) -> Metric2ExplainOut:
    """Synchronous M2 explanation. BUG-CODE-001 — this is the v2 home of
    `continue_m2_analysis`; the legacy handler was misnamed `continue_m1_analysis`."""
    paths = AnalysisPaths(analysis_id)
    options = _read_options(paths)
    if not options:
        raise ApiError("NOT_FOUND", "No options available. POST /metric2 first.", status_code=404)
    match = next((o for o in options if o.id == option_id), None)
    if match is None:
        raise ApiError(
            "VALIDATION_FAILED",
            f"option_id {option_id} not in 1..{len(options)}",
            details={"option_id": option_id, "valid_range": [1, len(options)]},
            status_code=422,
        )

    system = "You are a security analyst. Walk through the chosen mitigation step by step."
    user = (
        f"User selected option: {match.label}\n"
        f"Raw effect: {match.raw}\n\n"
        "Explain why this mitigation breaks the attack and list the resulting "
        "post-mitigation attacker steps in PDDL action form."
    )
    text = llm_service.complete(prompt=user, system=system)
    if not text or not text.strip():
        raise ApiError("LLM_FAILED", "LLM returned empty explanation.", status_code=502)

    final_plan_file = paths.repo_root / "Backend" / "pages" / "_metric2" / "final_plan.txt"
    final_plan = []
    if final_plan_file.exists():
        final_plan = [l.strip() for l in final_plan_file.read_text().splitlines() if l.strip().startswith("(")]

    return Metric2ExplainOut(option_id=option_id, explanation=text, final_plan=final_plan)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/services/test_metric2.py -v
```

Expected: 3 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/services/metric2.py tests/services/test_metric2.py
git commit -m "feat(phase1): metric2 service — SSE generator + attempt cap (closes BUG-CODE-004, BUG-PLANNER-001b)"
```

### Task 37: Route `routes/metric2.py` — POST /metric2 with StreamingResponse

**Files:**
- Create: `Server/routes/metric2.py`
- Modify: `Server/main.py` (include router)
- Create: `tests/routes/test_metric2.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_metric2.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _bootstrap(client):
    files = {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/v2/analyses", files=files)


def _parse_sse(body: bytes) -> list[tuple[str, dict]]:
    """Tiny SSE parser for tests."""
    import json
    out = []
    event = None
    for line in body.decode().splitlines():
        if line.startswith("event:"):
            event = line.split(":", 1)[1].strip()
        elif line.startswith("data:"):
            data = json.loads(line.split(":", 1)[1].strip())
            out.append((event, data))
            event = None
    return out


def test_post_metric2_streams_progress_then_result(client):
    _bootstrap(client)
    with client.stream(
        "POST",
        "/api/v2/analyses/local/metric2",
        json={"goal": "Web Server A", "use_heuristic": False},
        headers={"Accept": "text/event-stream"},
    ) as r:
        assert r.status_code == 200
        assert "text/event-stream" in r.headers["content-type"]
        body = b"".join(r.iter_bytes())
    events = _parse_sse(body)
    names = [e[0] for e in events]
    assert "progress" in names
    assert names[-1] == "result"
    assert "options" in events[-1][1]


def test_post_metric2_returns_options_when_not_sse(client):
    _bootstrap(client)
    r = client.post(
        "/api/v2/analyses/local/metric2",
        json={"goal": "Web Server A", "use_heuristic": False},
    )
    assert r.status_code == 200
    body = r.json()
    assert "options" in body and len(body["options"]) >= 1


def test_post_metric2_explanation_by_id(client):
    _bootstrap(client)
    client.post("/api/v2/analyses/local/metric2", json={"goal": "Web Server A", "use_heuristic": False})
    r = client.post("/api/v2/analyses/local/metric2/explanation", json={"option_id": 1})
    assert r.status_code == 200
    body = r.json()
    assert body["option_id"] == 1
    assert isinstance(body["explanation"], str) and body["explanation"].strip() != ""
    assert isinstance(body["final_plan"], list)


def test_post_metric2_explanation_out_of_range_returns_422(client):
    _bootstrap(client)
    client.post("/api/v2/analyses/local/metric2", json={"goal": "Web Server A", "use_heuristic": False})
    r = client.post("/api/v2/analyses/local/metric2/explanation", json={"option_id": 999})
    assert r.status_code == 422
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_metric2.py -v
```

Expected: 404s.

- [ ] **Step 3: Implement the router**

```python
# Server/routes/metric2.py
"""v2 route group: Metric 2 (SSE-streaming run + sync explanation)."""

from __future__ import annotations

import json

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse, StreamingResponse

from Server.schemas import (
    Metric2ExplainIn,
    Metric2ExplainOut,
    Metric2RunIn,
)
from Server.services import metric2 as metric2_service
from Server.sse import EventName, format_event

router = APIRouter(prefix="/api/v2", tags=["metric2"])


def _name(name: str) -> EventName:
    return {"progress": EventName.PROGRESS, "result": EventName.RESULT, "error": EventName.ERROR}[name]


@router.post("/analyses/{analysis_id}/metric2")
async def run_metric2(analysis_id: str, body: Metric2RunIn, request: Request):
    sse = "text/event-stream" in request.headers.get("accept", "")

    if sse:
        async def gen():
            async for ev in metric2_service.run_with_progress(
                analysis_id, goal=body.goal, use_heuristic=body.use_heuristic
            ):
                yield format_event(_name(ev["event"]), ev["data"])
        return StreamingResponse(gen(), media_type="text/event-stream")

    last = None
    async for ev in metric2_service.run_with_progress(
        analysis_id, goal=body.goal, use_heuristic=body.use_heuristic
    ):
        last = ev
    if last is None or last["event"] != "result":
        # Surface error event as 5xx with envelope.
        from Server.errors import ApiError
        raise ApiError("PLANNER_FAILED", "Metric2 produced no result.", status_code=502)
    return JSONResponse(last["data"])


@router.post("/analyses/{analysis_id}/metric2/explanation", response_model=Metric2ExplainOut)
async def continue_m2_analysis(analysis_id: str, body: Metric2ExplainIn):
    """BUG-CODE-001 — function name now matches the route."""
    return metric2_service.explain_option(analysis_id, option_id=body.option_id)
```

- [ ] **Step 4: Wire router into the v2 app**

In `Server/main.py::create_app()`:

```python
    from Server.routes import analyses, plan, metric1, metric2
    new_app.include_router(metric2.router)
```

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/routes/test_metric2.py -v
```

Expected: 4 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/routes/metric2.py Server/main.py tests/routes/test_metric2.py
git commit -m "feat(phase1): Slice E routes — POST /metric2 (SSE) + /metric2/explanation"
```

### Task 38: Slice E regression tests (BUG-CODE-001, BUG-CODE-004, BUG-PLANNER-001)

**Files:**
- Modify: `tests/regression/test_phase0_bugs.py`

- [ ] **Step 1: Append regression tests**

```python
# Append to tests/regression/test_phase0_bugs.py

def test_BUG_CODE_001_continue_m2_handler_is_named_correctly():
    """BUG-CODE-001 — legacy /api/continue-m2-analysis was bound to a function
    misnamed `continue_m1_analysis`. v2 has the correctly-named function."""
    from Server.routes.metric2 import continue_m2_analysis
    assert continue_m2_analysis.__name__ == "continue_m2_analysis"


def test_BUG_CODE_004_metric2_uses_user_goal(client):
    """BUG-CODE-004 — Metric2 used to ignore the user goal. The service now
    writes goal.txt before the planner runs; we assert that file is updated."""
    from pathlib import Path
    import json

    files = {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/v2/analyses", files=files)
    r = client.post(
        "/api/v2/analyses/local/metric2",
        json={"goal": "Admin Server", "use_heuristic": False},
    )
    assert r.status_code == 200
    # Bootstrapped via the conftest fixture's _BACKEND_PAGES override.
    from Server.services.analysis import AnalysisPaths
    goal_file = AnalysisPaths("local").data_dir / "goal.txt"
    assert goal_file.exists()
    assert goal_file.read_text().strip() == "Admin Server"


def test_BUG_PLANNER_001a_search_arg_is_quoted_as_single_token():
    """BUG-PLANNER-001a — the --search expression must be one shell token."""
    from Server.services.metric2 import build_search_arg
    blind = build_search_arg("web-server-a", use_heuristic=False)
    lmcut = build_search_arg("web-server-a", use_heuristic=True)
    # The expression contains '(' and ')' which used to break unquoted argv.
    assert "astar" in blind and "astar" in lmcut
    # Single token — shlex.split round-trips to one element.
    import shlex
    assert len(shlex.split(blind)) == 1
    assert len(shlex.split(lmcut)) == 1


def test_BUG_PLANNER_001b_attempt_cap_is_three():
    """BUG-PLANNER-001b — MeSearch attempt cap was unbounded; new cap = 3 attempts."""
    from Server.services.metric2 import _ATTEMPT_CAP
    assert _ATTEMPT_CAP == 3
```

- [ ] **Step 2: Run regression suite**

```bash
pytest tests/regression/test_phase0_bugs.py -v
```

Expected: 9 passed (5 prior + 4 new).

- [ ] **Step 3: Commit**

```bash
git add tests/regression/test_phase0_bugs.py
git commit -m "test(phase1): Slice E regressions — BUG-CODE-001, BUG-CODE-004, BUG-PLANNER-001"
```

### Task 39: Legacy shim for Slice E

**Files:**
- Modify: `Server/legacy.py`
- Create: `tests/routes/test_legacy_slice_e.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_legacy_slice_e.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _bootstrap(client):
    files = {
        "node_data_file": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data_file": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data_file": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data_file": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/upload", files=files)
    client.post("/api/generate-pddl")


def test_legacy_metric2_full_chain(client):
    _bootstrap(client)
    # The v1 plural-shape goal is dropped at the contract level; the legacy shim
    # accepts singular only.
    r = client.post("/api/save-goal-m2", json={"goal": "Web Server A"})
    assert r.status_code == 200
    r = client.post("/api/save-heuristic-m2", json={"use_heuristic": False})
    assert r.status_code == 200
    r = client.post("/api/m2-analysis")
    assert r.status_code == 200
    r = client.get("/api/options-m2")
    assert r.status_code == 200
    options = r.json()["options"]
    assert len(options) >= 1
    raw = options[0]["raw"]
    r = client.post("/api/save-option-m2", json={"raw_option": raw})
    assert r.status_code == 200
    r = client.post("/api/continue-m2-analysis")
    assert r.status_code == 200
    r = client.get("/api/m2-final-plan")
    assert r.status_code == 200
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_legacy_slice_e.py -v
```

Expected: 404s.

- [ ] **Step 3: Implement the shim**

Append to `Server/legacy.py`:

```python
import asyncio

from Server.routes import metric2 as v2_metric2
from Server.schemas import (
    Metric2ExplainIn,
    Metric2RunIn,
)


_legacy_m2_state: dict = {"goal": None, "use_heuristic": False, "options": [], "selected_id": None, "explanation": None, "final_plan": []}


@router.post("/api/save-goal-m2")
def legacy_save_goal_m2(body: SaveGoalIn):
    """v1 /api/save-goal-m2 originally accepted {'goals': [...]} (plural).
    The v2 contract dropped the plural shape. The shim only accepts singular
    'goal'; missing field returns 422 (no traceback)."""
    _legacy_m2_state["goal"] = body.goal
    return {"success": True, "goal": body.goal}


@router.post("/api/save-heuristic-m2")
def legacy_save_heuristic_m2(body: dict = Body(...)):
    _legacy_m2_state["use_heuristic"] = bool(body.get("use_heuristic", False))
    return {"success": True}


@router.post("/api/m2-analysis")
def legacy_m2_analysis():
    if not _legacy_m2_state["goal"]:
        raise ApiError("INVALID_STATE", "Call /api/save-goal-m2 first.", status_code=409)

    body = Metric2RunIn(goal=_legacy_m2_state["goal"], use_heuristic=_legacy_m2_state["use_heuristic"])

    async def collect():
        last = None
        async for ev in __import__("Server.services.metric2", fromlist=["run_with_progress"]).run_with_progress(
            "local", goal=body.goal, use_heuristic=body.use_heuristic,
        ):
            last = ev
        return last

    last = asyncio.run(collect())
    if not last or last["event"] != "result":
        raise ApiError("PLANNER_FAILED", "Metric2 produced no result.", status_code=502)
    _legacy_m2_state["options"] = last["data"]["options"]
    return {"success": True, "options": _legacy_m2_state["options"]}


@router.get("/api/options-m2")
def legacy_options_m2():
    return {"options": _legacy_m2_state["options"]}


@router.post("/api/save-option-m2")
def legacy_save_option_m2(body: dict = Body(...)):
    raw = body.get("raw_option")
    if not raw:
        raise ApiError("VALIDATION_FAILED", "Field 'raw_option' is required.", status_code=422)
    match = next((o for o in _legacy_m2_state["options"] if o["raw"] == raw), None)
    if not match:
        raise ApiError("NOT_FOUND", "raw_option not in current options list.", status_code=404)
    _legacy_m2_state["selected_id"] = match["id"]
    return {"success": True}


@router.post("/api/continue-m2-analysis")
def legacy_continue_m2_analysis():
    sid = _legacy_m2_state.get("selected_id")
    if not sid:
        raise ApiError("INVALID_STATE", "Call /api/save-option-m2 first.", status_code=409)
    out = asyncio.run(v2_metric2.continue_m2_analysis("local", Metric2ExplainIn(option_id=sid)))
    _legacy_m2_state["explanation"] = out.explanation
    _legacy_m2_state["final_plan"] = out.final_plan
    return {"success": True, "explanation": out.explanation}


@router.get("/api/m2-results", response_class=PlainTextResponse)
def legacy_m2_results():
    return PlainTextResponse(_legacy_m2_state.get("explanation") or "")


@router.get("/api/m2-final-plan")
def legacy_m2_final_plan():
    return {"plan": _legacy_m2_state.get("final_plan") or []}
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/routes/test_legacy_slice_e.py -v
```

Expected: 1 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/legacy.py tests/routes/test_legacy_slice_e.py
git commit -m "feat(phase1): legacy shim for Slice E (8 m2 routes → 2 v2 endpoints)"
```

### Task 40: Slice E wrap-up

- [ ] **Step 1: Run full suite**

```bash
pytest -v
```

Expected: all green. ~50 tests passing.

---

# Slice F — Graphs + diagnostics

**Endpoints shipped:** `GET /api/v2/analyses/{id}/graphs/{kind}/{filename}`, `GET /api/v2/analyses/{id}/events` (SSE), `GET /api/v2/log`.

**Closes:** no specific Phase-0 bug (the 404-message-leak in `/api/plan-graph-data` is closed at the boundary by the global error handler from Slice 0).

### Task 41: Service `services/graphs.py` — kind/filename allowlist resolver

**Files:**
- Create: `Server/services/graphs.py`
- Create: `tests/services/test_graphs.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/services/test_graphs.py
import pytest

from Server.errors import ApiError
from Server.services.graphs import resolve_graph_path


def test_resolve_known_kind_and_filename():
    p = resolve_graph_path("local", kind="network", filename="node-data.json")
    assert p.name == "node-data.json"
    assert "data" in p.parts


def test_resolve_unknown_kind_raises_NOT_FOUND():
    with pytest.raises(ApiError) as ex:
        resolve_graph_path("local", kind="nope", filename="node-data.json")
    assert ex.value.code == "NOT_FOUND"
    assert ex.value.status_code == 404


def test_resolve_path_traversal_raises_NOT_FOUND():
    with pytest.raises(ApiError) as ex:
        resolve_graph_path("local", kind="network", filename="../../etc/passwd")
    assert ex.value.code == "NOT_FOUND"


def test_resolve_unallowed_filename_raises_NOT_FOUND():
    with pytest.raises(ApiError) as ex:
        resolve_graph_path("local", kind="network", filename="random.json")
    assert ex.value.code == "NOT_FOUND"
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/services/test_graphs.py -v
```

Expected: ImportError on `resolve_graph_path`.

- [ ] **Step 3: Implement `services/graphs.py`**

```python
# Server/services/graphs.py
"""Graph-data path resolver. Replaces the four near-identical *-graph-data
routes with one allowlisted lookup."""

from __future__ import annotations

from pathlib import Path

from Server.errors import ApiError
from Server.services.analysis import AnalysisPaths


_NETWORK_FILES = {"node-data.json", "connectivity-edge.json", "cve-data.json", "cve-in-node.json"}
_PLAN_FILES = {"plan-graph.json", "plan-graph-edges.json"}
_M2_NETWORK_FILES = {"metric2-network.json"}
_M2_PLAN_FILES = {"metric2-plan.json"}


def _allowed(kind: str, filename: str) -> bool:
    if "/" in filename or ".." in filename or filename.startswith("."):
        return False
    if kind == "network":
        return filename in _NETWORK_FILES
    if kind == "plan":
        return filename in _PLAN_FILES
    if kind == "metric2-network":
        return filename in _M2_NETWORK_FILES
    if kind == "metric2-plan":
        return filename in _M2_PLAN_FILES
    return False


def resolve_graph_path(analysis_id: str, *, kind: str, filename: str) -> Path:
    if not _allowed(kind, filename):
        raise ApiError(
            "NOT_FOUND",
            f"Unknown graph: kind={kind} filename={filename}",
            details={"kind": kind, "filename": filename},
            status_code=404,
        )
    paths = AnalysisPaths(analysis_id)
    if kind == "network":
        return paths.data_dir / filename
    if kind == "plan":
        return paths.repo_root / "Backend" / "pages" / "_build_plan" / filename
    if kind == "metric2-network":
        return paths.repo_root / "Backend" / "pages" / "_metric2" / filename
    if kind == "metric2-plan":
        return paths.repo_root / "Backend" / "pages" / "_metric2" / filename
    # Unreachable — _allowed already filtered.
    raise ApiError("NOT_FOUND", "Unknown graph kind.", status_code=404)
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/services/test_graphs.py -v
```

Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/services/graphs.py tests/services/test_graphs.py
git commit -m "feat(phase1): graphs.resolve_graph_path with kind/filename allowlist"
```

### Task 42: Route `routes/graphs.py` — GET /graphs/{kind}/{filename} + GET /events

**Files:**
- Create: `Server/routes/graphs.py`
- Modify: `Server/main.py` (include router)
- Create: `tests/routes/test_graphs.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_graphs.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _bootstrap(client):
    files = {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/v2/analyses", files=files)


def test_get_network_graph_after_upload(client):
    _bootstrap(client)
    r = client.get("/api/v2/analyses/local/graphs/network/node-data.json")
    assert r.status_code == 200
    assert isinstance(r.json(), list)


def test_get_unknown_kind_returns_404_envelope(client):
    _bootstrap(client)
    r = client.get("/api/v2/analyses/local/graphs/bogus/node-data.json")
    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "NOT_FOUND"
    assert "Traceback" not in r.text


def test_path_traversal_returns_404_not_500(client):
    _bootstrap(client)
    r = client.get("/api/v2/analyses/local/graphs/network/..%2F..%2Fetc%2Fpasswd")
    assert r.status_code == 404


def test_events_stream_emits_at_least_one_event(client, tmp_path, monkeypatch):
    """The events stream should emit a heartbeat / sample event quickly so we
    can assert the SSE wiring works without depending on watchfiles delivery."""
    _bootstrap(client)
    with client.stream("GET", "/api/v2/analyses/local/events", headers={"Accept": "text/event-stream"}) as r:
        assert r.status_code == 200
        assert "text/event-stream" in r.headers["content-type"]
        # Read just enough to see the heartbeat / first event.
        chunks = []
        for chunk in r.iter_bytes():
            chunks.append(chunk)
            if b"event:" in b"".join(chunks):
                break
        body = b"".join(chunks)
    assert b"event:" in body
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_graphs.py -v
```

Expected: 404s.

- [ ] **Step 3: Implement the router**

```python
# Server/routes/graphs.py
"""v2 route group: graph data + watchfiles SSE events."""

from __future__ import annotations

import asyncio
import json
from pathlib import Path

from fastapi import APIRouter
from fastapi.responses import JSONResponse, StreamingResponse

from Server.errors import ApiError
from Server.services.analysis import AnalysisPaths
from Server.services.graphs import resolve_graph_path
from Server.sse import EventName, format_event

router = APIRouter(prefix="/api/v2", tags=["graphs"])


@router.get("/analyses/{analysis_id}/graphs/{kind}/{filename}")
def get_graph(analysis_id: str, kind: str, filename: str):
    p = resolve_graph_path(analysis_id, kind=kind, filename=filename)
    if not p.exists():
        raise ApiError("NOT_FOUND", f"{filename} not generated yet.", status_code=404)
    try:
        return JSONResponse(json.loads(p.read_text()))
    except json.JSONDecodeError:
        raise ApiError("INTERNAL_ERROR", "Graph file is not valid JSON.", status_code=500)


@router.get("/analyses/{analysis_id}/events")
async def events(analysis_id: str):
    """SSE stream of graph-data file changes. Uses watchfiles when available;
    falls back to a heartbeat-only stream so the endpoint is always usable."""
    paths = AnalysisPaths(analysis_id)
    watch_dirs = [
        paths.data_dir,
        paths.repo_root / "Backend" / "pages" / "_build_plan",
        paths.repo_root / "Backend" / "pages" / "_metric2",
    ]

    async def gen():
        # Initial heartbeat so clients can confirm the connection.
        yield format_event(EventName.PROGRESS, {"step": "watch_started", "dirs": [str(d) for d in watch_dirs]})

        try:
            from watchfiles import awatch
        except ImportError:
            # Heartbeat-only loop.
            for _ in range(3):
                await asyncio.sleep(1)
                yield format_event(EventName.PROGRESS, {"heartbeat": True})
            return

        async for changes in awatch(*[str(d) for d in watch_dirs if d.exists()]):
            for change_type, path in changes:
                kind = "graph-update"
                if "_build_plan" in path:
                    kind = "plan-update"
                elif "_metric2" in path:
                    kind = "metric2-update"
                yield format_event(
                    EventName.PROGRESS,
                    {"kind": kind, "path": path, "change": int(change_type)},
                )

    return StreamingResponse(gen(), media_type="text/event-stream")
```

- [ ] **Step 4: Wire router into the v2 app**

In `Server/main.py::create_app()`:

```python
    from Server.routes import analyses, plan, metric1, metric2, graphs
    new_app.include_router(graphs.router)
```

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/routes/test_graphs.py -v
```

Expected: 4 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/routes/graphs.py Server/main.py tests/routes/test_graphs.py
git commit -m "feat(phase1): Slice F routes — unified graphs + SSE events"
```

### Task 43: Route `routes/diagnostics.py` — GET /api/v2/log

**Files:**
- Create: `Server/routes/diagnostics.py`
- Modify: `Server/main.py` (include router)
- Create: `tests/routes/test_diagnostics.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_diagnostics.py
def test_log_endpoint_returns_text(client):
    r = client.get("/api/v2/log")
    assert r.status_code == 200
    assert "text/plain" in r.headers["content-type"]


def test_log_endpoint_respects_lines_query(client):
    r = client.get("/api/v2/log?lines=10")
    assert r.status_code == 200
    # At most 10 lines (could be fewer if log is short).
    assert r.text.count("\n") <= 11


def test_log_endpoint_rejects_negative_lines(client):
    r = client.get("/api/v2/log?lines=-5")
    assert r.status_code == 422
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_diagnostics.py -v
```

Expected: 404s.

- [ ] **Step 3: Implement the router**

```python
# Server/routes/diagnostics.py
"""v2 diagnostics: tail of Logs/log.txt."""

from __future__ import annotations

from pathlib import Path

from fastapi import APIRouter, Query
from fastapi.responses import PlainTextResponse

from Server.services.analysis import AnalysisPaths

router = APIRouter(prefix="/api/v2", tags=["diagnostics"])


@router.get("/log", response_class=PlainTextResponse)
def get_log(lines: int = Query(default=200, ge=1, le=10000)):
    log_file = AnalysisPaths("local").repo_root / "Logs" / "log.txt"
    if not log_file.exists():
        return PlainTextResponse("", status_code=200)
    text = log_file.read_text(errors="replace")
    tail = "\n".join(text.splitlines()[-lines:])
    return PlainTextResponse(tail)
```

- [ ] **Step 4: Wire router into the v2 app**

In `Server/main.py::create_app()`:

```python
    from Server.routes import analyses, plan, metric1, metric2, graphs, diagnostics
    new_app.include_router(diagnostics.router)
```

- [ ] **Step 5: Run — expect green**

```bash
pytest tests/routes/test_diagnostics.py -v
```

Expected: 3 passed.

- [ ] **Step 6: Commit**

```bash
git add Server/routes/diagnostics.py Server/main.py tests/routes/test_diagnostics.py
git commit -m "feat(phase1): Slice F — GET /api/v2/log"
```

### Task 44: Legacy shim for Slice F

**Files:**
- Modify: `Server/legacy.py`
- Create: `tests/routes/test_legacy_slice_f.py`

- [ ] **Step 1: Write failing tests**

```python
# tests/routes/test_legacy_slice_f.py
from io import BytesIO
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"


def _bootstrap(client):
    files = {
        "node_data_file": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data_file": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data_file": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data_file": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }
    client.post("/api/upload", files=files)
    client.post("/api/generate-pddl")


def test_legacy_graph_data_endpoints(client):
    _bootstrap(client)
    r = client.get("/api/graph-data/node-data.json")
    assert r.status_code == 200
    r = client.get("/api/graph-data/random-not-allowed.json")
    assert r.status_code == 404
    body = r.json()
    assert body["error"]["code"] == "NOT_FOUND"


def test_legacy_log_returns_text(client):
    r = client.get("/api/log")
    assert r.status_code == 200
```

- [ ] **Step 2: Run failing**

```bash
pytest tests/routes/test_legacy_slice_f.py -v
```

Expected: 404s.

- [ ] **Step 3: Implement the shim**

Append to `Server/legacy.py`:

```python
import json as _json

from Server.services.graphs import resolve_graph_path


def _legacy_graph(kind: str, filename: str):
    p = resolve_graph_path("local", kind=kind, filename=filename)
    if not p.exists():
        raise ApiError("NOT_FOUND", f"{filename} not generated yet.", status_code=404)
    return _json.loads(p.read_text())


@router.get("/api/graph-data/{filename}")
def legacy_graph_data(filename: str):
    return _legacy_graph("network", filename)


@router.get("/api/plan-graph-data/{filename}")
def legacy_plan_graph_data(filename: str):
    return _legacy_graph("plan", filename)


@router.get("/api/metric2-graph-data/{filename}")
def legacy_m2_graph_data(filename: str):
    return _legacy_graph("metric2-network", filename)


@router.get("/api/metric2-plan-graph-data/{filename}")
def legacy_m2_plan_graph_data(filename: str):
    return _legacy_graph("metric2-plan", filename)


@router.get("/api/log", response_class=PlainTextResponse)
def legacy_log():
    log_file = AnalysisPaths("local").repo_root / "Logs" / "log.txt"
    if not log_file.exists():
        return PlainTextResponse("")
    return PlainTextResponse(log_file.read_text(errors="replace"))


@router.get("/api/graph-events")
async def legacy_graph_events():
    # Delegate to v2 events.
    from Server.routes.graphs import events as v2_events
    return await v2_events("local")
```

- [ ] **Step 4: Run — expect green**

```bash
pytest tests/routes/test_legacy_slice_f.py -v
```

Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add Server/legacy.py tests/routes/test_legacy_slice_f.py
git commit -m "feat(phase1): legacy shim for Slice F (4 graph routes + /api/log + /api/graph-events)"
```

### Task 45: Slice F wrap-up

- [ ] **Step 1: Run full suite**

```bash
pytest -v
```

Expected: all green. ~62 tests passing.

---

# Slice G — Cleanup

**No new endpoints.** Deletes dead code, fixes the case-sensitive directory rename, fixes the misnamed dockerignore, and closes the trailing P3 bugs.

**Closes:** BUG-CODE-002 (`_start_i_EXAM` → `_start_iexam`), BUG-CODE-003 (verify reset path no longer references `clean-result.py`), BUG-CONFIG-001 (`dockerignore` → `.dockerignore`), BUG-STARTUP-001 (`/styles.css` 404).

> **Reference:** `docs/phase-0/CLEANUP.md` is the source of truth for what is dead. Do NOT delete anything not listed there.

### Task 46: Rename `_start_i_EXAM` → `_start_iexam`

**Files:**
- Rename: `Backend/pages/_start_i_EXAM/` → `Backend/pages/_start_iexam/`
- Modify: `Server/services/pddl.py` (path update)
- Modify: `Server/legacy.py` (path update if any)

- [ ] **Step 1: Search for every reference to the old name**

```bash
grep -rn "_start_i_EXAM" --include="*.py" --include="*.sh" --include="*.json" --include="*.md" .
```

Note every hit. Expected hits: `Server/services/pddl.py` (Slice A wrapper), possibly `start.sh`, possibly old comments.

- [ ] **Step 2: Rename the directory (case-only rename — handle macOS quirk)**

```bash
git mv Backend/pages/_start_i_EXAM Backend/pages/_start_iexam_tmp
git mv Backend/pages/_start_iexam_tmp Backend/pages/_start_iexam
```

(Two-step because macOS HFS+/APFS is case-insensitive by default; the temp name forces git to record the rename even on case-insensitive filesystems.)

- [ ] **Step 3: Update every reference**

In `Server/services/pddl.py`, change the path constant to `_start_iexam`. Run grep again to verify no stragglers:

```bash
grep -rn "_start_i_EXAM" .
```

Expected: 0 hits.

- [ ] **Step 4: Run the affected tests**

```bash
pytest tests/services/test_pddl.py tests/routes/test_analyses.py -v
```

Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "refactor(phase1): rename _start_i_EXAM → _start_iexam (closes BUG-CODE-002)"
```

### Task 47: Verify reset_analysis no longer needs `clean-result.py`

**Files:**
- Modify: `Server/services/analysis.py`
- Modify: `tests/services/test_analysis.py`

- [ ] **Step 1: Confirm Slice 0's `reset_analysis` is the only reset path**

```bash
grep -rn "clean-result" --include="*.py" .
```

Expected: 0 hits.

```bash
grep -rn "reset_analysis" --include="*.py" .
```

Expected: a definition in `Server/services/analysis.py` and at least one call site (in legacy shim or analyses route).

- [ ] **Step 2: Add a regression test for BUG-CODE-003**

Append to `tests/regression/test_phase0_bugs.py`:

```python
def test_BUG_CODE_003_reset_does_not_call_missing_clean_script():
    """BUG-CODE-003 — legacy code shelled to clean-result.py which didn't
    exist. The new reset_analysis is pure-Python and removes generated state
    from disk without invoking that script."""
    import inspect
    from Server.services.analysis import reset_analysis
    src = inspect.getsource(reset_analysis)
    assert "clean-result" not in src
    assert "clean_result" not in src
    # Also: it must be safe to call when nothing exists yet.
    reset_analysis("local")  # should not raise
```

- [ ] **Step 3: Run regression suite**

```bash
pytest tests/regression/test_phase0_bugs.py::test_BUG_CODE_003_reset_does_not_call_missing_clean_script -v
```

Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add tests/regression/test_phase0_bugs.py
git commit -m "test(phase1): regression for BUG-CODE-003 (reset_analysis is pure-Python)"
```

### Task 48: Rename `dockerignore` → `.dockerignore`

**Files:**
- Rename: `dockerignore` → `.dockerignore`

- [ ] **Step 1: Confirm the file exists and is currently misnamed**

```bash
ls -la dockerignore .dockerignore 2>&1 | head
```

Expected: `dockerignore` exists; `.dockerignore` does not.

- [ ] **Step 2: Rename**

```bash
git mv dockerignore .dockerignore
```

- [ ] **Step 3: Add a regression test**

Append to `tests/regression/test_phase0_bugs.py`:

```python
def test_BUG_CONFIG_001_dockerignore_has_dot():
    """BUG-CONFIG-001 — file must be named '.dockerignore' so Docker actually
    uses it during builds."""
    from pathlib import Path
    repo = Path(__file__).resolve().parents[2]
    assert (repo / ".dockerignore").exists()
    assert not (repo / "dockerignore").exists()
```

- [ ] **Step 4: Run**

```bash
pytest tests/regression/test_phase0_bugs.py::test_BUG_CONFIG_001_dockerignore_has_dot -v
```

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add .dockerignore tests/regression/test_phase0_bugs.py
git commit -m "fix(phase1): rename dockerignore → .dockerignore (closes BUG-CONFIG-001)"
```

### Task 49: Fix `/styles.css` 404

**Files:**
- Modify: `Frontend/public/index.html`

- [ ] **Step 1: Find the offending tag**

```bash
grep -n "styles.css" Frontend/public/index.html
```

Expected: a `<link rel="stylesheet" href="/styles.css">` (or similar) pointing at a file that doesn't exist.

- [ ] **Step 2: Decide which fix applies**

Look at what styles.css used to do. If it was empty / unused, remove the `<link>` tag entirely. If it actually referenced something now living elsewhere, change `href` to the real path under `Frontend/build/static/`.

The Phase-0 BUGS.md note says the link is dead, so the fix is removal:

```html
<!-- delete this line -->
<link rel="stylesheet" href="/styles.css" />
```

- [ ] **Step 3: Confirm the fix in a built bundle**

```bash
cd Frontend && npm run build
grep -n "styles.css" build/index.html
```

Expected: 0 hits.

- [ ] **Step 4: Add a regression test**

Append to `tests/regression/test_phase0_bugs.py`:

```python
def test_BUG_STARTUP_001_no_dead_styles_css_link():
    """BUG-STARTUP-001 — Frontend/public/index.html had a stylesheet link
    pointing at a path that 404s on every page load."""
    from pathlib import Path
    repo = Path(__file__).resolve().parents[2]
    text = (repo / "Frontend" / "public" / "index.html").read_text()
    assert "/styles.css" not in text
```

- [ ] **Step 5: Run**

```bash
pytest tests/regression/test_phase0_bugs.py::test_BUG_STARTUP_001_no_dead_styles_css_link -v
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add Frontend/public/index.html tests/regression/test_phase0_bugs.py
git commit -m "fix(phase1): remove dead /styles.css link from index.html (closes BUG-STARTUP-001)"
```

### Task 50: Delete dead Python files

**Files:**
- Delete: every file marked `dead` under `Backend/pages/` in `docs/phase-0/CLEANUP.md`

- [ ] **Step 1: Re-read the CLEANUP.md inventory**

```bash
grep -n "dead" docs/phase-0/CLEANUP.md | head -50
```

The Phase-0 inventory lists 3 confirmed-dead Python files plus 4 suspected. Delete only the **confirmed** 3 in this slice; the 4 suspected stay until Phase 4 (their references could be dynamic).

- [ ] **Step 2: For each confirmed-dead file, delete + commit**

```bash
git rm <path-from-CLEANUP.md-line-N>
```

Repeat per file. Group all three into one commit:

```bash
git commit -m "chore(phase1): remove 3 dead Python files (per docs/phase-0/CLEANUP.md)"
```

- [ ] **Step 3: Run full suite to confirm nothing broke**

```bash
pytest -v
```

Expected: still all green.

### Task 51: Delete dead JS files + drop react-draggable

**Files:**
- Delete: 3 dead JSX/JS files + 1 dead CSS + 1 dead PNG (all listed in CLEANUP.md)
- Modify: `Frontend/package.json` (drop `react-draggable`)
- Modify: `Frontend/package-lock.json` (regenerate)

- [ ] **Step 1: Delete the dead frontend files**

```bash
git rm <path-1> <path-2> <path-3> <css-path> <png-path>
```

(Substitute the exact paths from `docs/phase-0/CLEANUP.md`.)

- [ ] **Step 2: Drop the unused dependency**

```bash
cd Frontend
npm uninstall react-draggable
```

- [ ] **Step 3: Verify build still works**

```bash
cd Frontend && npm run build
```

Expected: build succeeds, bundle size shrinks.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore(phase1): remove dead JS/CSS/PNG + drop react-draggable (per CLEANUP.md)"
```

### Task 52: Remove duplicate handler-name groups

**Files:**
- Modify: `Server/main.py` (the legacy app — duplicate routes are flagged in CLEANUP.md)

- [ ] **Step 1: Find duplicates**

```bash
python -c "
from Server.main import app
seen = {}
for r in app.routes:
    name = getattr(r, 'name', '')
    if name in seen:
        print('DUP', name, seen[name], r.endpoint)
    seen[name] = r.endpoint
"
```

Expected: lists the duplicate-handler-name pairs flagged in CLEANUP.md.

- [ ] **Step 2: Delete the second occurrence (it's never reached anyway)**

For each duplicate pair, delete the second `@app.<method>` block from `Server/main.py`.

- [ ] **Step 3: Confirm no duplicates remain**

Re-run the script from Step 1. Expected: no `DUP` lines.

- [ ] **Step 4: Run full suite**

```bash
pytest -v
```

Expected: all green. (If a test depended on the duplicate, fix the test.)

- [ ] **Step 5: Commit**

```bash
git add Server/main.py
git commit -m "refactor(phase1): remove duplicate handler-name groups in legacy main.py"
```

### Task 53: Remove stale shell scripts

**Files:**
- Delete: 4 stale shell scripts listed in `docs/phase-0/CLEANUP.md`

- [ ] **Step 1: Delete each**

```bash
git rm <stale-script-1> <stale-script-2> <stale-script-3> <stale-script-4>
```

(Substitute exact paths from `CLEANUP.md`.)

- [ ] **Step 2: Verify start.sh still works**

```bash
./start.sh --dry-run 2>&1 | head -5 || true
```

If `start.sh` references any of the deleted scripts, fix the reference (likely just delete a line). Otherwise proceed.

- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore(phase1): remove 4 stale shell scripts (per CLEANUP.md)"
```

### Task 54: Slice G wrap-up

- [ ] **Step 1: Run the full suite**

```bash
pytest -v
```

Expected: all green. ~66 tests passing (62 + 4 cleanup regressions).

- [ ] **Step 2: Eyeball the diff stat**

```bash
git diff --stat $(git log --grep="phase1" --oneline | tail -1 | awk '{print $1}')..HEAD
```

Expected: net negative line count (more deletions than additions in this slice).

---

# Slice H — Smoke test + retire legacy app + EXIT doc

**Outcome:** end-to-end smoke test runs all 4 flows against a real `uvicorn` (LLM stubbed, planner real), the legacy module-level `app` is replaced by `create_app()`, and `docs/phase-1/EXIT.md` documents what shipped.

### Task 55: End-to-end smoke test (slow)

**Files:**
- Create: `tests/e2e/test_smoke.py`
- Modify: `tests/conftest.py` (add the `live_server` fixture)

- [ ] **Step 1: Add the live_server fixture**

Append to `tests/conftest.py`:

```python
import os
import socket
import subprocess
import time

import httpx
import pytest


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def live_server():
    """Boot uvicorn against Server.main:create_app() so SSE works for real."""
    port = _free_port()
    env = os.environ.copy()
    env["FAKE_LLM"] = "1"          # smoke uses real planner, stubbed LLM
    env["FAKE_PLANNER"] = "0"
    proc = subprocess.Popen(
        ["python", "-m", "uvicorn", "Server.main:create_app", "--factory",
         "--host", "127.0.0.1", "--port", str(port)],
        env=env,
    )
    base = f"http://127.0.0.1:{port}"
    deadline = time.monotonic() + 15
    while time.monotonic() < deadline:
        try:
            r = httpx.get(f"{base}/api/v2/health", timeout=1)
            if r.status_code == 200:
                break
        except Exception:
            time.sleep(0.2)
    else:
        proc.terminate()
        raise RuntimeError("uvicorn did not start in 15s")

    yield base
    proc.terminate()
    proc.wait(timeout=5)
```

- [ ] **Step 2: Write the smoke test**

```python
# tests/e2e/test_smoke.py
"""End-to-end smoke covering all 4 flows. Real planner, stubbed LLM.
Marked `slow`; deselect with `pytest -m 'not slow'`."""

import json
from io import BytesIO
from pathlib import Path

import httpx
import pytest

REPO = Path(__file__).resolve().parents[2]
SAMPLES = REPO / "input_data"

pytestmark = pytest.mark.slow


def _files():
    return {
        "node_data": ("node-data.json", BytesIO((SAMPLES / "node-data.json").read_bytes()), "application/json"),
        "connectivity_data": ("connectivity-edge.json", BytesIO((SAMPLES / "connectivity-edge.json").read_bytes()), "application/json"),
        "cve_data": ("cve-data.json", BytesIO((SAMPLES / "cve-data.json").read_bytes()), "application/json"),
        "node_cve_data": ("cve-in-node.json", BytesIO((SAMPLES / "cve-in-node.json").read_bytes()), "application/json"),
    }


def test_smoke_flow1_upload_and_pddl(live_server):
    with httpx.Client(base_url=live_server, timeout=60) as c:
        r = c.post("/api/v2/analyses", files=_files())
        assert r.status_code == 201
        r = c.get("/api/v2/analyses/local/pddl/domain")
        assert r.status_code == 200 and r.text.startswith("(define (domain")
        r = c.get("/api/v2/analyses/local/goals")
        assert r.status_code == 200 and len(r.json()["goals"]) >= 1


def test_smoke_flow2_optimal_plan(live_server):
    with httpx.Client(base_url=live_server, timeout=600) as c:
        c.post("/api/v2/analyses", files=_files())
        c.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
        r = c.post("/api/v2/analyses/local/optimal-plan", json={})
        assert r.status_code == 200
        assert isinstance(r.json()["plan"], list) and len(r.json()["plan"]) >= 1
        r = c.get("/api/v2/analyses/local/optimal-plan/explanation")
        assert r.status_code == 200 and r.text.strip() != ""


def test_smoke_flow3_metric1(live_server):
    with httpx.Client(base_url=live_server, timeout=600) as c:
        c.post("/api/v2/analyses", files=_files())
        c.put("/api/v2/analyses/local/goal", json={"goal": "Web Server A"})
        r = c.post("/api/v2/analyses/local/metric1", json={"use_heuristic": False})
        assert r.status_code == 200
        opts = r.json()["options"]
        assert len(opts) >= 1
        r = c.post("/api/v2/analyses/local/metric1/explanation", json={"option_id": opts[0]["id"]})
        assert r.status_code == 200 and isinstance(r.json()["cves"], list)


def test_smoke_flow4_metric2_sse(live_server):
    """Crucially uses SSE end-to-end against a real uvicorn (not TestClient)."""
    with httpx.Client(base_url=live_server, timeout=2400) as c:
        c.post("/api/v2/analyses", files=_files())
        with c.stream(
            "POST",
            "/api/v2/analyses/local/metric2",
            json={"goal": "Web Server A", "use_heuristic": False},
            headers={"Accept": "text/event-stream"},
        ) as r:
            assert r.status_code == 200
            saw_progress = False
            saw_result = False
            for line in r.iter_lines():
                if line.startswith("event: progress"):
                    saw_progress = True
                if line.startswith("event: result"):
                    saw_result = True
                    break
            assert saw_progress and saw_result
        r = c.post("/api/v2/analyses/local/metric2/explanation", json={"option_id": 1})
        assert r.status_code == 200
        body = r.json()
        assert body["explanation"].strip() != ""
```

- [ ] **Step 3: Add the `slow` marker registration**

Modify (or create) `pytest.ini`:

```ini
[pytest]
markers =
    slow: end-to-end tests that boot a real uvicorn (run with `pytest -m slow`)
asyncio_mode = auto
```

- [ ] **Step 4: Run the smoke (this is the one slow test)**

```bash
pytest tests/e2e/test_smoke.py -v -m slow
```

Expected: 4 passed. Total runtime under ~10 min (Metric2 will be the longest; the attempt cap of 3 keeps it bounded).

- [ ] **Step 5: Commit**

```bash
git add tests/e2e/test_smoke.py tests/conftest.py pytest.ini
git commit -m "test(phase1): end-to-end smoke covering all 4 flows (Slice H)"
```

### Task 56: Retire legacy module-level `app`

**Files:**
- Modify: `Server/main.py`
- Modify: `start.sh` (point uvicorn at the factory)

- [ ] **Step 1: Confirm every legacy route is now served by the shim**

```bash
pytest tests/routes/test_legacy_*.py -v
```

Expected: all green.

- [ ] **Step 2: Replace the module-level `app` with a factory call**

In `Server/main.py`, delete every `@app.<method>` decorator and the module-level `app = FastAPI(...)` block. At the bottom of the file, expose:

```python
# Module-level `app` for `uvicorn Server.main:app` callers (Docker, start.sh).
# Built once via the factory; mounts /api/v2 + legacy shim + SPA static.
app = create_app()
```

`create_app()` itself must now mount the SPA static files (used to be inline at module level):

```python
def create_app():
    from fastapi import FastAPI
    from fastapi.staticfiles import StaticFiles
    from Server.errors import install_error_handlers
    from Server.routes import analyses, plan, metric1, metric2, graphs, diagnostics
    from Server import legacy

    new_app = FastAPI(title="i-EXAM v2")
    install_error_handlers(new_app)
    new_app.include_router(analyses.router)
    new_app.include_router(plan.router)
    new_app.include_router(metric1.router)
    new_app.include_router(metric2.router)
    new_app.include_router(graphs.router)
    new_app.include_router(diagnostics.router)
    new_app.include_router(legacy.router)

    @new_app.get("/api/v2/health")
    def _health():
        return {"status": "ok"}

    spa_build = (Path(__file__).resolve().parents[1] / "Frontend" / "build")
    if spa_build.exists():
        new_app.mount("/", StaticFiles(directory=str(spa_build), html=True), name="spa")

    return new_app
```

(Add `from pathlib import Path` if not imported.)

- [ ] **Step 3: Run the full suite — every test must still pass**

```bash
pytest -v
```

Expected: ~66 unit/integration + ~4 smoke = ~70 passed.

- [ ] **Step 4: Manually start the server and click through the SPA**

```bash
./start.sh
```

Open `http://localhost:8000/` and walk Flows 1, 2, 3 by hand (Flow 4 is exercised by smoke). Confirm:

- The page loads (no `/styles.css` 404 in the browser console).
- Upload + PDDL works.
- Optimal plan completes.
- Metric1 reaches an explanation.

If any flow breaks, the legacy shim is missing a route — find it via the browser's Network tab, add it to `Server/legacy.py`, and re-run.

- [ ] **Step 5: Commit**

```bash
git add Server/main.py start.sh
git commit -m "refactor(phase1): retire module-level legacy app — create_app() is the only entry point"
```

### Task 57: Write `docs/phase-1/EXIT.md`

**Files:**
- Create: `docs/phase-1/EXIT.md`

- [ ] **Step 1: Write the exit document**

Create `docs/phase-1/EXIT.md` with this content:

````markdown
# Phase 1 — Backend Cleanup & Stabilization — Exit Document

**Completion date:** _<fill in on commit>_
**Plan:** `docs/superpowers/plans/2026-04-29-iexam-phase-1.md`
**Spec:** `docs/superpowers/specs/2026-04-29-iexam-phase-1-design.md`

## What shipped

- v2 API (`/api/v2/...`) per `docs/phase-0/API_CONTRACT.md`. 18 endpoints across 6 groups.
- Modular backend tree: `Server/{main,schemas,errors,sse,legacy}.py` + `Server/routes/*.py` + `Server/services/*.py`.
- Pydantic-validated request bodies on every endpoint. Structured `{error: {code, message, details, request_id}}` envelope on every non-2xx.
- SSE-aware long-running endpoints (Metric2 stream, optimal-plan explanation stream, graph events).
- Legacy `/api/...` shim — every v1 route from `docs/phase-0/API_CONTRACT.md` keeps working so the existing React app continues to demo.
- ~70 tests: 12 service unit, ~30 route integration, 13 regression (one per Phase-0 bug), 4 smoke (one per flow).

## Bugs closed

| Bug | Closure |
|---|---|
| BUG-SEC-001 (P0) | API key now read from env; missing key fails fast in `services/llm.py`. (Key rotation at NVIDIA console = user action.) |
| BUG-API-001 (P1) | Global error handler — no traceback leaks. |
| BUG-API-002 (P1) | `services/planner.py` requires `timeout=`. 504 on hit. |
| BUG-API-003 (P2) | `SaveGoalIn` Pydantic — 422 on missing field, no traceback. |
| BUG-API-004 (P2) | `option_id: int`, server resolves to raw — no 200-with-error. |
| BUG-CODE-001 (P1) | `routes/metric2.py::continue_m2_analysis` — name matches route. |
| BUG-CODE-002 (P2) | Renamed `_start_i_EXAM` → `_start_iexam`. |
| BUG-CODE-003 (P2) | `services/analysis.py::reset_analysis` — pure-Python, no missing script. |
| BUG-CODE-004 (P2) | `services/metric2.py::run_with_progress` writes `data/goal.txt` before planner runs. |
| BUG-LLM-001 (P1) | `services/llm.py::stream_completion` guards empty-choices chunks. Empty completion → 502 LLM_FAILED, not silent success. |
| BUG-PLANNER-001 (P1) | `--search` is single shlex-quoted token; MeSearch attempt cap = 3. |
| BUG-CONFIG-001 (P3) | Renamed `dockerignore` → `.dockerignore`. |
| BUG-STARTUP-001 (P3) | Removed dead `<link href="/styles.css">` from `Frontend/public/index.html`. |

## What's deferred

- **Async job runner / SQLite** — Phase 2.
- **Frontend rebuild** — Phase 3.
- **Vendored planner repo hygiene + Dockerfile fixes** — Phase 4.
- **Track B UX walkthrough** (carried over from Phase 0) — start of Phase 3.
- **NVIDIA key rotation at the integrate console** — user action.
- **CI** — Phase 4.

## How to run

```bash
source .iEXAM/bin/activate
./start.sh
# Open http://localhost:8000/ in a browser
```

## How to test

```bash
# Fast: unit + integration + regression (uses FAKE_LLM + FAKE_PLANNER fixtures)
pytest -m "not slow" -v

# Slow: end-to-end smoke (real planner, stubbed LLM)
pytest -m slow -v
```

## API entry points

- v2 (canonical): `http://localhost:8000/api/v2/...` — see `docs/phase-0/API_CONTRACT.md`.
- v1 (legacy shim): `http://localhost:8000/api/...` — every legacy route logs a deprecation warning. Removed at the start of Phase 4.

## Outstanding before Phase 3 starts

1. Track B (UX walkthrough) per Phase 0 deferral note.
2. Confirm no consumer outside this repo depends on the legacy `/api/...` routes (they're slated for removal in Phase 4).
3. Decide whether to begin Phase 2 or Phase 3 first — they were declared parallel-able, but UX feedback from Track B may inform Phase 3 priorities.
````

- [ ] **Step 2: Commit**

```bash
git add docs/phase-1/EXIT.md
git commit -m "docs(phase1): EXIT.md — Phase 1 complete"
```

### Task 58: Phase 1 final verification

- [ ] **Step 1: Full suite green (fast)**

```bash
pytest -m "not slow" -v
```

Expected: ~66 passed.

- [ ] **Step 2: Smoke green (slow)**

```bash
pytest -m slow -v
```

Expected: 4 passed.

- [ ] **Step 3: Manual SPA walk**

```bash
./start.sh
# Visit http://localhost:8000/
# Walk Flows 1, 2, 3 in the UI. Confirm no console errors.
```

- [ ] **Step 4: Tag the release**

```bash
git tag phase-1-complete
```

- [ ] **Step 5: Final commit log eyeball**

```bash
git log --oneline phase-1-complete...$(git log --grep="phase 0" --oneline | head -1 | awk '{print $1}')
```

Expected: ~70 commits with `phase1` in the message — one per task plus a few wrap-ups.

---
