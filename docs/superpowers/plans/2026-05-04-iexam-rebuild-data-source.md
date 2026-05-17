# iEXAM Rebuild — Data Source Implementation Plan (Plan 2a, Slices 4–5)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire up the data-source layer of the Start page. The user can either (a) upload 4 JSON files into named slots, or (b) load a bundled example dataset. Files are validated against schemas, saved under canonical filenames, and a cross-file consistency check runs once the dataset is complete. Dataset status is reflected in the Sidebar's Dataset panel and in a new section of the Start page that replaces the Plan-1 "next step placeholder."

**Architecture:** Backend Pydantic schemas mirror the ACG JSON shapes — which are **object/dict-keyed** (e.g., `{ "n0": { name, IP, ... }, "n1": { ... } }`), NOT arrays as the original design draft assumed. Frontend Zod schemas mirror the Pydantic shapes for instant client-side validation. TanStack Query manages dataset state with cache invalidation on upload/reset. Files persist to `Backend/pages/data/` under canonical names (`node-data.json`, `connectivity-edge.json`, `cve-data.json`, `cve-in-node.json`) regardless of the user's filename.

**Tech Stack additions:** Zod (frontend schema validation), TanStack Query v5 (server state), `python-multipart` (FastAPI file uploads).

**Spec:** `docs/superpowers/specs/2026-04-29-iexam-rebuild-start-page-design.md`
**Predecessor plan:** `docs/superpowers/plans/2026-04-29-iexam-rebuild-foundation.md` (Slices 1–3, complete)

---

## Schema Reality Check

The actual sample data in `input_data/` uses object/dict shapes, not arrays. Plan code reflects this:

```jsonc
// node-data.json — { node_id: NodeRecord }
{ "n0": { "name": "Attacker", "IP": "192.168.1.23", "location": "external",
          "internet": "yes", "label": "0" }, ... }

// connectivity-edge.json — { edge_id: [source_node_id, target_node_id] }
{ "ce1": ["n0", "n1"], "ce2": ["n0", "n2"], ... }

// cve-data.json — { cve_id: CveRecord }   (note hyphenated "cve-id" key)
{ "CVE-2015-1635": { "cve-id": "CVE-2015-1635", "cvss_score": 10.0,
                     "system": "...", "vulnerability": "..." }, ... }

// cve-in-node.json — { node_id: [cve_id, ...] }
{ "n1": ["CVE-2015-1635"], "n2": ["CVE-2020-5902"], ... }
```

CVE records have many optional/free-form fields (e.g., `cause`, `driver`, `function`, `service-up`); we accept extras with `extra="allow"` (Pydantic) and `.passthrough()` (Zod).

---

## File Structure (created/modified by this plan)

```
api/
├── main.py                              MODIFY: mount acg/start router
├── routes/
│   ├── acg/__init__.py                  NEW (empty)
│   └── acg/start.py                     NEW: 6 routes
├── services/__init__.py                 NEW (empty)
├── services/acg/__init__.py             NEW (empty)
├── services/acg/dataset_service.py      NEW: read/write canonical files, validate
├── services/acg/consistency_service.py  NEW: cross-file checks
├── services/acg/example_service.py      NEW (Slice 5): discover + copy examples
├── schemas/__init__.py                  NEW (empty)
├── schemas/acg/__init__.py              NEW (empty)
├── schemas/acg/start.py                 NEW: Pydantic models for ACG start flow
├── tests/acg/__init__.py                NEW (empty)
├── tests/acg/test_dataset_service.py    NEW
├── tests/acg/test_consistency_service.py NEW
├── tests/acg/test_start_routes.py       NEW
└── tests/acg/test_example_service.py    NEW (Slice 5)

web/src/
├── lib/query-client.ts                  NEW: TanStack Query QueryClient
├── App.tsx                              MODIFY: wrap with QueryClientProvider
├── modes/acg/lib/
│   ├── schemas.ts                       NEW: Zod schemas (mirror Pydantic)
│   └── api.ts                           NEW: TanStack Query hooks
├── modes/acg/components/start/
│   ├── FileSlot.tsx                     NEW: single-slot upload + validation feedback
│   ├── FileDropZone.tsx                 NEW: 4-slot grid + reset
│   ├── ConsistencyResult.tsx            NEW: inline result display
│   ├── DatasetSummary.tsx               NEW: post-upload summary card
│   ├── ExampleList.tsx                  NEW (Slice 5): bundled example picker
│   └── FileSlot.test.tsx                NEW
├── components/shared/Sidebar.tsx        MODIFY: dataset status panel reads server state
└── modes/acg/pages/Start.tsx            MODIFY: render FileDropZone or ExampleList based on source

input_data/
└── test-network/                        MIGRATE: copy existing input_data/*.json into a "test-network" subdir
```

---

## Slice 4 — Upload (backend + frontend)

End state: User picks "New Network Data" on the Start page, drops 4 JSON files, sees per-slot validation, sees a cross-file consistency result, sees a "Dataset loaded" summary card. Refreshing the page rehydrates the same state from `GET /api/acg/dataset`. Sidebar Dataset panel shows live status.

### Task 4.1: Pydantic schemas

**Files:**
- Create: `api/schemas/__init__.py`, `api/schemas/acg/__init__.py`, `api/schemas/acg/start.py`

- [x] **Step 1: Create empty package files**

```bash
cd /Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset
touch api/schemas/__init__.py api/schemas/acg/__init__.py
```

- [x] **Step 2: Create `api/schemas/acg/start.py`**

```python
"""Pydantic schemas for the ACG Start-page flow.

The four uploaded JSON files are object/dict-keyed (NOT arrays):
  * node-data.json         {node_id: NodeRecord}
  * connectivity-edge.json {edge_id: [source_node_id, target_node_id]}
  * cve-data.json          {cve_id: CveRecord}     (note hyphenated "cve-id" key)
  * cve-in-node.json       {node_id: [cve_id, ...]}

CVE records carry many optional/free-form fields, so CveRecord allows extras.
NodeRecord likewise tolerates extras to absorb future iEXAM additions.
"""
from __future__ import annotations

from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, RootModel


# ---------- Slot identifiers ----------

SlotName = Literal["nodes", "edges", "cves", "cve_in_node"]
SLOT_NAMES: tuple[SlotName, ...] = ("nodes", "edges", "cves", "cve_in_node")

# Maps slot name → canonical filename written to Backend/pages/data/.
CANONICAL_FILENAMES: dict[SlotName, str] = {
    "nodes": "node-data.json",
    "edges": "connectivity-edge.json",
    "cves": "cve-data.json",
    "cve_in_node": "cve-in-node.json",
}


# ---------- Per-record models ----------

class NodeRecord(BaseModel):
    """A single network node. iEXAM tolerates additional fields per node."""

    name: str
    IP: str
    location: str
    internet: str
    label: str
    port: Optional[str] = None
    protocol: Optional[str] = None

    model_config = ConfigDict(extra="allow")


class CveRecord(BaseModel):
    """A single CVE entry. Many optional fields vary across CVEs."""

    cve_id: str = Field(alias="cve-id")
    cvss_score: float

    model_config = ConfigDict(extra="allow", populate_by_name=True)


# ---------- File-level RootModels ----------

class NodesFile(RootModel[dict[str, NodeRecord]]):
    """node-data.json — keyed by node id."""


class EdgesFile(RootModel[dict[str, tuple[str, str]]]):
    """connectivity-edge.json — keyed by edge id; value is [source, target]."""


class CvesFile(RootModel[dict[str, CveRecord]]):
    """cve-data.json — keyed by CVE id."""


class CveInNodeFile(RootModel[dict[str, list[str]]]):
    """cve-in-node.json — keyed by node id; value is list of CVE ids."""


# ---------- Response models ----------

class SlotStats(BaseModel):
    """Surface-level stats for a populated slot."""

    count: int
    saved_as: str


class SlotState(BaseModel):
    """Per-slot status reported by GET /api/acg/dataset."""

    filled: bool
    stats: Optional[SlotStats] = None


class ConsistencyIssue(BaseModel):
    """A single cross-file integrity finding."""

    severity: Literal["error", "warning"]
    code: str
    message: str
    details: Optional[dict] = None


class ConsistencyResult(BaseModel):
    """Aggregated cross-file consistency report."""

    ok: bool
    issues: list[ConsistencyIssue]


class DatasetStatus(BaseModel):
    """The dataset envelope returned by GET /api/acg/dataset."""

    slots: dict[SlotName, SlotState]
    consistency: Optional[ConsistencyResult] = None
    pddl_ready: bool = False


class UploadResponse(BaseModel):
    """Returned by POST /api/acg/upload/{slot}."""

    ok: bool
    slot: SlotName
    saved_as: str
    stats: SlotStats
    dataset: DatasetStatus
```

- [x] **Step 3: Sanity-import**

```bash
source .iEXAM/bin/activate
python -c "from api.schemas.acg.start import (
    SLOT_NAMES, CANONICAL_FILENAMES, NodesFile, EdgesFile, CvesFile,
    CveInNodeFile, DatasetStatus, UploadResponse, ConsistencyIssue
); print('ok')"
```
Expected: `ok`

- [x] **Step 4: Commit**

```bash
git add api/schemas
git commit -m "feat(api/acg): Pydantic schemas for upload, dataset status, consistency"
```

---

### Task 4.2: dataset_service (read/write canonical files, validate)

**Files:**
- Create: `api/services/__init__.py`, `api/services/acg/__init__.py`, `api/services/acg/dataset_service.py`

- [x] **Step 1: Create empty package files**

```bash
touch api/services/__init__.py api/services/acg/__init__.py
```

- [x] **Step 2: Create `api/services/acg/dataset_service.py`**

```python
"""Dataset I/O for ACG: validate uploaded JSON, save under canonical names,
read back the current dataset state.

All files live in `Backend/pages/data/` (existing convention). Atomic writes
go through `<canonical>.tmp` then `os.replace` so partial writes never appear.
"""
from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

from pydantic import ValidationError as PydanticValidationError

from api.core.config import DATA_DIR
from api.core.errors import InputValidationError, NotFoundError
from api.schemas.acg.start import (
    CANONICAL_FILENAMES,
    SLOT_NAMES,
    CveInNodeFile,
    CvesFile,
    DatasetStatus,
    EdgesFile,
    NodesFile,
    SlotName,
    SlotState,
    SlotStats,
)

SLOT_VALIDATORS: dict[SlotName, type] = {
    "nodes": NodesFile,
    "edges": EdgesFile,
    "cves": CvesFile,
    "cve_in_node": CveInNodeFile,
}


def _slot_path(slot: SlotName) -> Path:
    return DATA_DIR / CANONICAL_FILENAMES[slot]


def _ensure_data_dir() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)


def parse_and_validate(slot: SlotName, raw_text: str) -> dict[str, Any]:
    """Parse raw upload bytes as JSON and validate the slot's schema.

    Returns the validated payload as a plain dict (Pydantic-coerced). Raises
    InputValidationError with a structured `details` payload on failure.
    """
    if slot not in SLOT_VALIDATORS:
        raise InputValidationError(
            f"Unknown slot '{slot}'", details={"valid_slots": list(SLOT_NAMES)}
        )

    try:
        payload = json.loads(raw_text)
    except json.JSONDecodeError as exc:
        raise InputValidationError(
            "File is not valid JSON",
            details={"line": exc.lineno, "column": exc.colno, "msg": exc.msg},
        ) from exc

    Validator = SLOT_VALIDATORS[slot]
    try:
        model = Validator.model_validate(payload)
    except PydanticValidationError as exc:
        raise InputValidationError(
            f"Schema validation failed for slot '{slot}'",
            details={"errors": exc.errors(include_url=False)},
        ) from exc

    return model.model_dump(by_alias=True, mode="json")


def save_slot(slot: SlotName, validated: dict[str, Any]) -> SlotStats:
    """Atomically write the validated payload under its canonical name."""
    _ensure_data_dir()
    target = _slot_path(slot)
    tmp = target.with_suffix(target.suffix + ".tmp")
    tmp.write_text(json.dumps(validated, indent=2), encoding="utf-8")
    os.replace(tmp, target)
    return SlotStats(count=len(validated), saved_as=target.name)


def read_slot(slot: SlotName) -> dict[str, Any] | None:
    """Read the current canonical file for `slot`, or return None if absent."""
    path = _slot_path(slot)
    if not path.exists():
        return None
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise InputValidationError(
            f"Stored {path.name} is not valid JSON — file may be corrupted",
            details={"path": str(path), "msg": exc.msg},
        ) from exc


def slot_state(slot: SlotName) -> SlotState:
    """Build a SlotState for the current on-disk file."""
    path = _slot_path(slot)
    if not path.exists():
        return SlotState(filled=False)
    payload = read_slot(slot) or {}
    return SlotState(
        filled=True,
        stats=SlotStats(count=len(payload), saved_as=path.name),
    )


def reset_dataset() -> None:
    """Delete all 4 canonical files. Idempotent: missing files are ignored."""
    for slot in SLOT_NAMES:
        path = _slot_path(slot)
        if path.exists():
            path.unlink()


def pddl_files_present() -> bool:
    """True if both PDDL artifacts exist (slice 7 may rewrite this)."""
    from api.core.config import PDDL_DIR

    return (PDDL_DIR / "NetDomain.pddl").exists() and (
        PDDL_DIR / "newNetProblem.pddl"
    ).exists()


def dataset_status(consistency: Any | None = None) -> DatasetStatus:
    """Assemble the full DatasetStatus envelope."""
    return DatasetStatus(
        slots={slot: slot_state(slot) for slot in SLOT_NAMES},
        consistency=consistency,
        pddl_ready=pddl_files_present(),
    )


def all_slots_filled() -> bool:
    return all(slot_state(slot).filled for slot in SLOT_NAMES)


def require_slot(slot: SlotName) -> dict[str, Any]:
    """Like `read_slot` but raises NotFoundError if missing."""
    payload = read_slot(slot)
    if payload is None:
        raise NotFoundError(
            f"Slot '{slot}' has no data uploaded yet",
            details={"slot": slot, "expected_path": str(_slot_path(slot))},
        )
    return payload
```

- [x] **Step 3: Sanity-import**

```bash
python -c "from api.services.acg.dataset_service import (
    parse_and_validate, save_slot, slot_state, dataset_status,
    reset_dataset, all_slots_filled, require_slot
); print('ok')"
```
Expected: `ok`

- [x] **Step 4: Commit**

```bash
git add api/services
git commit -m "feat(api/acg): dataset_service with canonical-name + atomic write"
```

---

### Task 4.3: consistency_service (cross-file integrity checks)

**Files:**
- Create: `api/services/acg/consistency_service.py`

- [x] **Step 1: Create the file**

```python
"""Cross-file consistency checks for the ACG dataset.

Run once all 4 slots are populated. Each issue carries a code so the frontend
can render specific guidance. Issues are split into errors (block proceeding)
and warnings (informational, but proceed allowed).
"""
from __future__ import annotations

from typing import Any

from api.schemas.acg.start import ConsistencyIssue, ConsistencyResult


def check_consistency(
    nodes: dict[str, Any],
    edges: dict[str, Any],
    cves: dict[str, Any],
    cve_in_node: dict[str, Any],
) -> ConsistencyResult:
    """Aggregate all cross-file checks. `ok=True` only if no errors."""
    issues: list[ConsistencyIssue] = []
    issues.extend(_edges_reference_known_nodes(nodes, edges))
    issues.extend(_cve_in_node_keys_known(nodes, cve_in_node))
    issues.extend(_cve_in_node_values_known(cves, cve_in_node))
    issues.extend(_orphan_cves(cves, cve_in_node))
    issues.extend(_nodes_without_cves(nodes, cve_in_node))
    has_error = any(issue.severity == "error" for issue in issues)
    return ConsistencyResult(ok=not has_error, issues=issues)


def _edges_reference_known_nodes(
    nodes: dict[str, Any], edges: dict[str, Any]
) -> list[ConsistencyIssue]:
    out: list[ConsistencyIssue] = []
    node_ids = set(nodes.keys())
    for edge_id, endpoints in edges.items():
        if not isinstance(endpoints, (list, tuple)) or len(endpoints) != 2:
            out.append(ConsistencyIssue(
                severity="error",
                code="edge_malformed",
                message=f"Edge '{edge_id}' is not a 2-element [source, target] tuple",
                details={"edge_id": edge_id, "value": endpoints},
            ))
            continue
        src, dst = endpoints
        for unknown in (n for n in (src, dst) if n not in node_ids):
            out.append(ConsistencyIssue(
                severity="error",
                code="edge_unknown_node",
                message=f"Edge '{edge_id}' references unknown node '{unknown}'",
                details={"edge_id": edge_id, "unknown_node": unknown},
            ))
    return out


def _cve_in_node_keys_known(
    nodes: dict[str, Any], cve_in_node: dict[str, Any]
) -> list[ConsistencyIssue]:
    node_ids = set(nodes.keys())
    return [
        ConsistencyIssue(
            severity="error",
            code="cve_in_node_unknown_node",
            message=f"cve-in-node entry references unknown node '{node_id}'",
            details={"node_id": node_id},
        )
        for node_id in cve_in_node.keys()
        if node_id not in node_ids
    ]


def _cve_in_node_values_known(
    cves: dict[str, Any], cve_in_node: dict[str, Any]
) -> list[ConsistencyIssue]:
    cve_ids = set(cves.keys())
    out: list[ConsistencyIssue] = []
    for node_id, cve_list in cve_in_node.items():
        if not isinstance(cve_list, list):
            out.append(ConsistencyIssue(
                severity="error",
                code="cve_in_node_value_malformed",
                message=f"cve-in-node['{node_id}'] is not a list",
                details={"node_id": node_id, "value": cve_list},
            ))
            continue
        for cve_id in cve_list:
            if cve_id not in cve_ids:
                out.append(ConsistencyIssue(
                    severity="error",
                    code="cve_in_node_unknown_cve",
                    message=f"Node '{node_id}' references unknown CVE '{cve_id}'",
                    details={"node_id": node_id, "unknown_cve": cve_id},
                ))
    return out


def _orphan_cves(
    cves: dict[str, Any], cve_in_node: dict[str, Any]
) -> list[ConsistencyIssue]:
    referenced: set[str] = set()
    for cve_list in cve_in_node.values():
        if isinstance(cve_list, list):
            referenced.update(cve_list)
    orphans = [cid for cid in cves.keys() if cid not in referenced]
    if not orphans:
        return []
    return [ConsistencyIssue(
        severity="warning",
        code="orphan_cves",
        message=f"{len(orphans)} CVE record(s) are not referenced by any node",
        details={"orphan_cves": orphans},
    )]


def _nodes_without_cves(
    nodes: dict[str, Any], cve_in_node: dict[str, Any]
) -> list[ConsistencyIssue]:
    nodes_with_cves = {
        node_id for node_id, cve_list in cve_in_node.items()
        if isinstance(cve_list, list) and cve_list
    }
    bare = [nid for nid in nodes.keys() if nid not in nodes_with_cves]
    if not bare:
        return []
    return [ConsistencyIssue(
        severity="warning",
        code="nodes_without_cves",
        message=f"{len(bare)} node(s) have no CVE entries (this may be intentional)",
        details={"nodes_without_cves": bare},
    )]
```

- [x] **Step 2: Sanity-import**

```bash
python -c "from api.services.acg.consistency_service import check_consistency; print('ok')"
```

- [x] **Step 3: Commit**

```bash
git add api/services/acg/consistency_service.py
git commit -m "feat(api/acg): consistency_service for cross-file integrity checks"
```

---

### Task 4.4: routes/acg/start.py — POST /upload/{slot}

**Files:**
- Create: `api/routes/acg/__init__.py`, `api/routes/acg/start.py`
- Modify: `api/main.py`
- Install: `python-multipart`

- [x] **Step 1: Install python-multipart**

```bash
source .iEXAM/bin/activate
pip install python-multipart
```

- [x] **Step 2: Create empty package init**

```bash
touch api/routes/acg/__init__.py
```

- [x] **Step 3: Create `api/routes/acg/start.py`**

```python
"""ACG Start-page routes: upload, dataset status, reset, examples (slice 5)."""
from __future__ import annotations

from fastapi import APIRouter, UploadFile

from api.core.errors import InputValidationError
from api.schemas.acg.start import (
    DatasetStatus,
    SlotName,
    UploadResponse,
)
from api.services.acg import consistency_service, dataset_service

router = APIRouter(prefix="/api/acg", tags=["acg-start"])

MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB hard cap; raise if real datasets need more


@router.post("/upload/{slot}", response_model=UploadResponse)
async def upload_slot(slot: SlotName, file: UploadFile) -> UploadResponse:
    """Upload one of the four named files into its slot.

    The user may upload with any filename; the saved file always uses the
    slot's canonical name (e.g., `node-data.json`).
    """
    raw_bytes = await file.read()
    if len(raw_bytes) > MAX_UPLOAD_BYTES:
        raise InputValidationError(
            f"File exceeds size cap of {MAX_UPLOAD_BYTES} bytes",
            details={"size": len(raw_bytes), "cap": MAX_UPLOAD_BYTES},
        )
    try:
        text = raw_bytes.decode("utf-8")
    except UnicodeDecodeError as exc:
        raise InputValidationError(
            "File is not UTF-8 encoded",
            details={"reason": exc.reason},
        ) from exc

    validated = dataset_service.parse_and_validate(slot, text)
    stats = dataset_service.save_slot(slot, validated)

    consistency = _maybe_consistency()
    return UploadResponse(
        ok=True,
        slot=slot,
        saved_as=stats.saved_as,
        stats=stats,
        dataset=dataset_service.dataset_status(consistency=consistency),
    )


def _maybe_consistency():
    """Run consistency checks only if all 4 slots are populated."""
    if not dataset_service.all_slots_filled():
        return None
    nodes = dataset_service.require_slot("nodes")
    edges = dataset_service.require_slot("edges")
    cves = dataset_service.require_slot("cves")
    cve_in_node = dataset_service.require_slot("cve_in_node")
    return consistency_service.check_consistency(nodes, edges, cves, cve_in_node)


@router.get("/dataset", response_model=DatasetStatus)
def get_dataset() -> DatasetStatus:
    """Current dataset envelope: per-slot state + consistency (when complete)."""
    return dataset_service.dataset_status(consistency=_maybe_consistency())


@router.post("/dataset/reset", response_model=DatasetStatus)
def reset_dataset() -> DatasetStatus:
    """Delete all 4 canonical files. Idempotent."""
    dataset_service.reset_dataset()
    return dataset_service.dataset_status(consistency=None)
```

- [x] **Step 4: Mount the new router in `api/main.py`**

Replace the `from api.routes import health` line and the `app.include_router(health.router)` line with:

```python
from api.routes import health
from api.routes.acg import start as acg_start
```

and:

```python
app.include_router(health.router)
app.include_router(acg_start.router)
```

(Read `api/main.py` first to confirm exact context, then make the change.)

- [x] **Step 5: Smoke-test**

```bash
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 &
sleep 2
curl -s http://127.0.0.1:8000/api/acg/dataset | python -m json.tool
kill %1
```
Expected JSON shape:
```json
{
  "slots": {
    "nodes": {"filled": false, "stats": null},
    "edges": {"filled": false, "stats": null},
    "cves": {"filled": false, "stats": null},
    "cve_in_node": {"filled": false, "stats": null}
  },
  "consistency": null,
  "pddl_ready": false
}
```
(Or `pddl_ready: true` if legacy PDDL files happen to be present — that's fine for now.)

- [x] **Step 6: Commit**

```bash
git add api/routes api/main.py
git commit -m "feat(api/acg): /upload/{slot}, /dataset, /dataset/reset routes"
```

- [x] **Step 7: Pin python-multipart in requirements.txt**

Append to `requirements.txt`:

```
python-multipart>=0.0.9
```

```bash
git add requirements.txt
git commit -m "chore(api): pin python-multipart for FastAPI file uploads"
```

---

### Task 4.5: Backend tests — services and routes

**Files:**
- Create: `api/tests/acg/__init__.py`, `api/tests/acg/conftest.py`, `api/tests/acg/test_dataset_service.py`, `api/tests/acg/test_consistency_service.py`, `api/tests/acg/test_start_routes.py`

- [x] **Step 1: Create empty package init**

```bash
touch api/tests/acg/__init__.py
```

- [x] **Step 2: Create `api/tests/acg/conftest.py`** (shared fixtures + per-test data dir isolation)

```python
"""Fixtures for ACG tests.

`isolated_data_dir` overrides `api.core.config.DATA_DIR` and
`api.core.config.PDDL_DIR` to per-test temp dirs so tests don't write to
the real Backend/pages/data and don't see legacy PDDL files.
"""
from __future__ import annotations

import importlib
from pathlib import Path

import pytest


@pytest.fixture()
def isolated_data_dir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    data = tmp_path / "data"
    pddl = tmp_path / "pddl"
    data.mkdir()
    pddl.mkdir()

    from api.core import config as cfg

    monkeypatch.setattr(cfg, "DATA_DIR", data)
    monkeypatch.setattr(cfg, "PDDL_DIR", pddl)

    # The dataset_service module captured DATA_DIR at import time via
    # `from api.core.config import DATA_DIR` — reimport so it picks up the patched value.
    import api.services.acg.dataset_service as ds
    importlib.reload(ds)
    yield data
    importlib.reload(ds)  # restore module state for the next test session


@pytest.fixture()
def sample_nodes() -> dict:
    return {
        "n0": {"name": "Attacker", "IP": "1.1.1.1", "location": "external",
               "internet": "yes", "label": "0"},
        "n1": {"name": "Web", "IP": "1.1.1.2", "location": "external",
               "internet": "yes", "label": "1", "port": "p-80",
               "protocol": "http"},
    }


@pytest.fixture()
def sample_edges() -> dict:
    return {"ce1": ["n0", "n1"]}


@pytest.fixture()
def sample_cves() -> dict:
    return {"CVE-2015-1635": {"cve-id": "CVE-2015-1635", "cvss_score": 10.0,
                              "system": "Windows"}}


@pytest.fixture()
def sample_cve_in_node() -> dict:
    return {"n1": ["CVE-2015-1635"]}
```

- [x] **Step 3: Create `api/tests/acg/test_dataset_service.py`**

```python
"""dataset_service unit tests."""
from __future__ import annotations

import json
from pathlib import Path

import pytest

from api.core.errors import InputValidationError, NotFoundError


def test_parse_and_validate_accepts_valid_nodes(isolated_data_dir, sample_nodes):
    from api.services.acg import dataset_service as ds
    out = ds.parse_and_validate("nodes", json.dumps(sample_nodes))
    assert "n0" in out and out["n0"]["IP"] == "1.1.1.1"


def test_parse_and_validate_rejects_invalid_json(isolated_data_dir):
    from api.services.acg import dataset_service as ds
    with pytest.raises(InputValidationError) as ei:
        ds.parse_and_validate("nodes", "{not valid")
    assert "not valid JSON" in ei.value.message


def test_parse_and_validate_rejects_array_for_nodes_slot(isolated_data_dir):
    """Sanity check that schema rejects an array (would have happened under
    the original spec which assumed arrays — caught here)."""
    from api.services.acg import dataset_service as ds
    with pytest.raises(InputValidationError):
        ds.parse_and_validate("nodes", "[]")


def test_parse_and_validate_rejects_unknown_slot(isolated_data_dir):
    from api.services.acg import dataset_service as ds
    with pytest.raises(InputValidationError):
        ds.parse_and_validate("bogus", "{}")  # type: ignore[arg-type]


def test_save_slot_writes_under_canonical_name(isolated_data_dir: Path, sample_nodes):
    from api.services.acg import dataset_service as ds
    validated = ds.parse_and_validate("nodes", json.dumps(sample_nodes))
    stats = ds.save_slot("nodes", validated)
    assert stats.saved_as == "node-data.json"
    target = isolated_data_dir / "node-data.json"
    assert target.exists()
    on_disk = json.loads(target.read_text())
    assert on_disk == validated


def test_slot_state_reports_count_after_save(isolated_data_dir, sample_nodes):
    from api.services.acg import dataset_service as ds
    validated = ds.parse_and_validate("nodes", json.dumps(sample_nodes))
    ds.save_slot("nodes", validated)
    state = ds.slot_state("nodes")
    assert state.filled is True
    assert state.stats is not None
    assert state.stats.count == len(sample_nodes)


def test_reset_dataset_removes_all_files(
    isolated_data_dir, sample_nodes, sample_edges, sample_cves, sample_cve_in_node
):
    from api.services.acg import dataset_service as ds
    for slot, payload in (
        ("nodes", sample_nodes),
        ("edges", sample_edges),
        ("cves", sample_cves),
        ("cve_in_node", sample_cve_in_node),
    ):
        ds.save_slot(slot, ds.parse_and_validate(slot, json.dumps(payload)))
    assert ds.all_slots_filled()
    ds.reset_dataset()
    assert not ds.all_slots_filled()


def test_require_slot_raises_when_missing(isolated_data_dir):
    from api.services.acg import dataset_service as ds
    with pytest.raises(NotFoundError):
        ds.require_slot("nodes")


def test_dataset_status_envelope_shape(isolated_data_dir):
    from api.services.acg import dataset_service as ds
    status = ds.dataset_status()
    assert set(status.slots.keys()) == {"nodes", "edges", "cves", "cve_in_node"}
    assert status.consistency is None
    assert status.pddl_ready is False
```

- [x] **Step 4: Create `api/tests/acg/test_consistency_service.py`**

```python
"""consistency_service unit tests."""
from __future__ import annotations

from api.services.acg.consistency_service import check_consistency


def test_clean_dataset_has_no_errors(
    sample_nodes, sample_edges, sample_cves, sample_cve_in_node, isolated_data_dir
):
    result = check_consistency(
        sample_nodes, sample_edges, sample_cves, sample_cve_in_node
    )
    errors = [i for i in result.issues if i.severity == "error"]
    assert errors == []
    assert result.ok is True


def test_edge_referencing_unknown_node_is_error(sample_nodes, sample_cves):
    edges = {"ce_bad": ["n0", "n_missing"]}
    cve_in_node = {}
    result = check_consistency(sample_nodes, edges, sample_cves, cve_in_node)
    codes = [i.code for i in result.issues if i.severity == "error"]
    assert "edge_unknown_node" in codes
    assert result.ok is False


def test_malformed_edge_tuple_is_error(sample_nodes, sample_cves):
    edges = {"ce_bad": ["only_one"]}
    result = check_consistency(sample_nodes, edges, sample_cves, {})
    assert any(i.code == "edge_malformed" for i in result.issues)


def test_cve_in_node_with_unknown_node_is_error(
    sample_nodes, sample_edges, sample_cves
):
    cve_in_node = {"n_missing": ["CVE-2015-1635"]}
    result = check_consistency(sample_nodes, sample_edges, sample_cves, cve_in_node)
    assert any(i.code == "cve_in_node_unknown_node" for i in result.issues)


def test_cve_in_node_with_unknown_cve_is_error(
    sample_nodes, sample_edges, sample_cves
):
    cve_in_node = {"n1": ["CVE-DOES-NOT-EXIST"]}
    result = check_consistency(sample_nodes, sample_edges, sample_cves, cve_in_node)
    assert any(i.code == "cve_in_node_unknown_cve" for i in result.issues)


def test_orphan_cves_are_warnings_not_errors(sample_nodes, sample_edges):
    cves = {
        "CVE-2015-1635": {"cve-id": "CVE-2015-1635", "cvss_score": 10.0},
        "CVE-2099-9999": {"cve-id": "CVE-2099-9999", "cvss_score": 5.0},  # orphan
    }
    cve_in_node = {"n1": ["CVE-2015-1635"]}
    result = check_consistency(sample_nodes, sample_edges, cves, cve_in_node)
    warnings = [i for i in result.issues if i.severity == "warning"]
    assert any(w.code == "orphan_cves" for w in warnings)
    # Orphan CVEs alone don't make the dataset invalid:
    assert result.ok is True
```

- [x] **Step 5: Create `api/tests/acg/test_start_routes.py`**

```python
"""Route-level tests for /api/acg/start.

Uses TestClient with the real app; isolated_data_dir keeps writes in tmp.
"""
from __future__ import annotations

import importlib
import json
from io import BytesIO

import pytest
from fastapi.testclient import TestClient


@pytest.fixture()
def client(isolated_data_dir):
    # Ensure dataset_service was reloaded against patched DATA_DIR (conftest does this),
    # then build a fresh app instance.
    import api.routes.acg.start as start_module
    importlib.reload(start_module)
    from api.main import create_app
    return TestClient(create_app())


def _upload(client: TestClient, slot: str, payload: dict, filename: str = "x.json"):
    return client.post(
        f"/api/acg/upload/{slot}",
        files={"file": (filename, BytesIO(json.dumps(payload).encode()), "application/json")},
    )


def test_upload_nodes_saves_under_canonical_name(client, sample_nodes):
    response = _upload(client, "nodes", sample_nodes, filename="my-fancy-name.json")
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["ok"] is True
    assert body["saved_as"] == "node-data.json"
    assert body["dataset"]["slots"]["nodes"]["filled"] is True


def test_upload_with_invalid_json_returns_422_with_error_envelope(client):
    response = client.post(
        "/api/acg/upload/nodes",
        files={"file": ("x.json", BytesIO(b"{not valid"), "application/json")},
    )
    assert response.status_code == 422
    body = response.json()
    assert "error" in body
    assert body["error"]["code"] == "validation_error"


def test_upload_with_unknown_slot_returns_422(client, sample_nodes):
    response = client.post(
        "/api/acg/upload/bogus",
        files={"file": ("x.json", BytesIO(json.dumps(sample_nodes).encode()))},
    )
    # FastAPI's path Literal validator rejects unknown slot before our code runs:
    assert response.status_code == 422


def test_dataset_endpoint_returns_envelope_when_empty(client):
    response = client.get("/api/acg/dataset")
    assert response.status_code == 200
    body = response.json()
    assert all(slot["filled"] is False for slot in body["slots"].values())
    assert body["consistency"] is None


def test_full_upload_run_yields_consistency_result(
    client, sample_nodes, sample_edges, sample_cves, sample_cve_in_node
):
    _upload(client, "nodes", sample_nodes)
    _upload(client, "edges", sample_edges)
    _upload(client, "cves", sample_cves)
    response = _upload(client, "cve_in_node", sample_cve_in_node)
    assert response.status_code == 200
    body = response.json()
    assert body["dataset"]["consistency"] is not None
    assert body["dataset"]["consistency"]["ok"] is True


def test_reset_clears_dataset(client, sample_nodes):
    _upload(client, "nodes", sample_nodes)
    response = client.post("/api/acg/dataset/reset")
    assert response.status_code == 200
    body = response.json()
    assert body["slots"]["nodes"]["filled"] is False
```

- [x] **Step 6: Run all backend tests**

```bash
python -m pytest api/tests -v
```
Expected: 5 (existing) + 9 (dataset_service) + 6 (consistency) + 6 (routes) = 26 tests pass.

- [x] **Step 7: Commit**

```bash
git add api/tests
git commit -m "test(api/acg): dataset_service, consistency_service, and route tests"
```

---

### Task 4.6: TanStack Query setup in web/

**Files:**
- Create: `web/src/lib/query-client.ts`
- Modify: `web/src/App.tsx`, `web/package.json`

- [x] **Step 1: Install TanStack Query**

```bash
cd web
npm install @tanstack/react-query @tanstack/react-query-devtools
```

- [x] **Step 2: Create `web/src/lib/query-client.ts`**

```ts
import { QueryClient } from "@tanstack/react-query";

/**
 * Application-wide TanStack Query client.
 *
 * Defaults are tuned for an admin tool that should reflect server changes
 * quickly: short staleTime so data refetches on focus/mount, no automatic
 * retries on 4xx errors.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 0,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (failureCount: number, error: unknown) => {
        // Don't retry user-error (4xx) responses.
        const status = (error as { status?: number } | null)?.status;
        if (status !== undefined && status >= 400 && status < 500) return false;
        return failureCount < 2;
      },
    },
  },
});
```

- [x] **Step 3: Wrap the app in `QueryClientProvider`** — replace `web/src/App.tsx`:

```tsx
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ThemeProvider } from "@/app/ThemeProvider";
import { Router } from "@/app/Router";
import { queryClient } from "@/lib/query-client";

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <Router />
      </ThemeProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
```

- [x] **Step 4: Verify build still passes**

```bash
npm run build
```

- [x] **Step 5: Commit**

```bash
cd ..
git add web/
git commit -m "feat(web): add TanStack Query (QueryClientProvider + devtools)"
```

---

### Task 4.7: Zod schemas (frontend mirror of Pydantic)

**Files:**
- Create: `web/src/modes/acg/lib/schemas.ts`

- [x] **Step 1: Install Zod**

```bash
cd web
npm install zod
```

- [x] **Step 2: Create `web/src/modes/acg/lib/schemas.ts`**

```ts
/**
 * ACG Start-page schemas (frontend mirror of api/schemas/acg/start.py).
 *
 * Used for instant-feedback validation on file drop; the backend re-validates
 * on `POST /api/acg/upload/{slot}` (defense in depth). Keep these in lock-step
 * with the Pydantic models — a future codegen step (pydantic2ts) is tracked
 * but not yet wired up.
 */
import { z } from "zod";

export const SLOT_NAMES = ["nodes", "edges", "cves", "cve_in_node"] as const;
export type SlotName = (typeof SLOT_NAMES)[number];

export const SLOT_LABEL: Record<SlotName, string> = {
  nodes: "Network Nodes",
  edges: "Connectivity Edges",
  cves: "CVE Data",
  cve_in_node: "CVE-in-Node Mapping",
};

export const CANONICAL_FILENAME: Record<SlotName, string> = {
  nodes: "node-data.json",
  edges: "connectivity-edge.json",
  cves: "cve-data.json",
  cve_in_node: "cve-in-node.json",
};

const nodeRecord = z
  .object({
    name: z.string(),
    IP: z.string(),
    location: z.string(),
    internet: z.string(),
    label: z.string(),
    port: z.string().optional(),
    protocol: z.string().optional(),
  })
  .passthrough();

const cveRecord = z
  .object({
    "cve-id": z.string(),
    cvss_score: z.number(),
  })
  .passthrough();

const edgeTuple = z.tuple([z.string(), z.string()]);

const nodesFile = z.record(z.string(), nodeRecord);
const edgesFile = z.record(z.string(), edgeTuple);
const cvesFile = z.record(z.string(), cveRecord);
const cveInNodeFile = z.record(z.string(), z.array(z.string()));

export const SLOT_SCHEMA: Record<SlotName, z.ZodType<unknown>> = {
  nodes: nodesFile,
  edges: edgesFile,
  cves: cvesFile,
  cve_in_node: cveInNodeFile,
};

export interface SlotStats {
  count: number;
  saved_as: string;
}

export interface SlotState {
  filled: boolean;
  stats: SlotStats | null;
}

export interface ConsistencyIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  details?: Record<string, unknown> | null;
}

export interface ConsistencyResult {
  ok: boolean;
  issues: ConsistencyIssue[];
}

export interface DatasetStatus {
  slots: Record<SlotName, SlotState>;
  consistency: ConsistencyResult | null;
  pddl_ready: boolean;
}

export interface UploadResponse {
  ok: boolean;
  slot: SlotName;
  saved_as: string;
  stats: SlotStats;
  dataset: DatasetStatus;
}

export interface ValidationOutcome {
  ok: boolean;
  /** Human-friendly summary; empty when ok=true. */
  message?: string;
  /** Element count if validation succeeded. */
  count?: number;
}

/** Run client-side validation. Returns a UI-friendly outcome (no exceptions). */
export function validateSlotPayload(slot: SlotName, payload: unknown): ValidationOutcome {
  const result = SLOT_SCHEMA[slot].safeParse(payload);
  if (result.success) {
    const value = result.data as Record<string, unknown>;
    return { ok: true, count: Object.keys(value).length };
  }
  const first = result.error.issues[0];
  const path = first.path.length > 0 ? ` at ${first.path.join(".")}` : "";
  return {
    ok: false,
    message: `${first.message}${path}`,
  };
}
```

- [x] **Step 3: Commit**

```bash
cd ..
git add web/
git commit -m "feat(web/acg): Zod schemas for the 4 upload slots (mirror Pydantic)"
```

---

### Task 4.8: API hooks (TanStack Query wrappers)

**Files:**
- Create: `web/src/modes/acg/lib/api.ts`

- [x] **Step 1: Create the file**

```ts
/**
 * TanStack Query hooks for the ACG dataset endpoints.
 *
 * Why one place: every component that reads the dataset shares the same
 * cache key, so a successful upload anywhere invalidates everywhere.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError, apiFetch } from "@/lib/api/client";
import type {
  DatasetStatus,
  SlotName,
  UploadResponse,
} from "./schemas";

const DATASET_KEY = ["acg", "dataset"] as const;

async function uploadFileToSlot(slot: SlotName, file: File): Promise<UploadResponse> {
  // multipart upload — bypass apiFetch (which forces JSON Content-Type).
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/acg/upload/${slot}`, { method: "POST", body: form });
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      throw new ApiError(res.status, text, `Non-JSON response (${res.status})`);
    }
  }
  if (!res.ok) throw new ApiError(res.status, body);
  return body as UploadResponse;
}

export function useDataset() {
  return useQuery<DatasetStatus, ApiError>({
    queryKey: DATASET_KEY,
    queryFn: () => apiFetch<DatasetStatus>("/api/acg/dataset"),
  });
}

export function useUploadSlot() {
  const qc = useQueryClient();
  return useMutation<
    UploadResponse,
    ApiError,
    { slot: SlotName; file: File }
  >({
    mutationFn: ({ slot, file }) => uploadFileToSlot(slot, file),
    onSuccess: (response) => {
      // Push the freshly returned dataset into cache to avoid an extra round trip.
      qc.setQueryData<DatasetStatus>(DATASET_KEY, response.dataset);
    },
  });
}

export function useResetDataset() {
  const qc = useQueryClient();
  return useMutation<DatasetStatus, ApiError, void>({
    mutationFn: () =>
      apiFetch<DatasetStatus>("/api/acg/dataset/reset", { method: "POST" }),
    onSuccess: (status) => {
      qc.setQueryData<DatasetStatus>(DATASET_KEY, status);
    },
  });
}
```

- [x] **Step 2: Commit**

```bash
git add web/
git commit -m "feat(web/acg): TanStack Query hooks for upload, dataset, reset"
```

---

### Task 4.9: FileSlot component

**Files:**
- Create: `web/src/modes/acg/components/start/FileSlot.tsx`

- [x] **Step 1: Create the component**

```tsx
import { useRef, useState } from "react";
import { CheckCircle2, FileWarning, Upload, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import {
  CANONICAL_FILENAME,
  SLOT_LABEL,
  type SlotName,
  type SlotState,
  validateSlotPayload,
} from "@/modes/acg/lib/schemas";
import { useUploadSlot } from "@/modes/acg/lib/api";

interface Props {
  slot: SlotName;
  state: SlotState;
}

type LocalState =
  | { kind: "idle" }
  | { kind: "validating"; filename: string }
  | { kind: "schema-error"; filename: string; message: string }
  | { kind: "uploading"; filename: string }
  | { kind: "server-error"; filename: string; message: string }
  | { kind: "uploaded"; filename: string; count: number };

/**
 * One of four file slots.
 *
 * On drop / pick:
 *   1. Read file as text.
 *   2. Run client-side Zod validation (instant feedback, no network).
 *   3. If schema OK, upload to /api/acg/upload/{slot}.
 *   4. Render the resolved state (uploaded count, server error, schema error).
 */
export function FileSlot({ slot, state }: Props) {
  const [local, setLocal] = useState<LocalState>({ kind: "idle" });
  const fileInputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadSlot();

  function handleFiles(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setLocal({ kind: "validating", filename: file.name });
    file.text().then((text) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch (err) {
        setLocal({
          kind: "schema-error",
          filename: file.name,
          message: `Not valid JSON: ${(err as Error).message}`,
        });
        return;
      }
      const outcome = validateSlotPayload(slot, parsed);
      if (!outcome.ok) {
        setLocal({
          kind: "schema-error",
          filename: file.name,
          message: outcome.message ?? "Schema validation failed",
        });
        return;
      }
      setLocal({ kind: "uploading", filename: file.name });
      upload.mutate(
        { slot, file },
        {
          onSuccess: (resp) =>
            setLocal({ kind: "uploaded", filename: file.name, count: resp.stats.count }),
          onError: (err) =>
            setLocal({
              kind: "server-error",
              filename: file.name,
              message: extractServerMessage(err),
            }),
        },
      );
    });
  }

  const filledFromServer = state.filled && state.stats !== null;
  const showCommitted =
    filledFromServer &&
    (local.kind === "idle" || local.kind === "uploaded");

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        handleFiles(e.dataTransfer.files);
      }}
      className={cn(
        "rounded-lg border bg-card p-4 space-y-3 transition-colors",
        local.kind === "schema-error" || local.kind === "server-error"
          ? "border-destructive"
          : showCommitted
          ? "border-primary"
          : "border-border hover:border-primary/50",
      )}
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium">{SLOT_LABEL[slot]}</p>
          <p className="text-xs text-muted-foreground font-mono">
            saved as {CANONICAL_FILENAME[slot]}
          </p>
        </div>
        <SlotStatusIcon local={local} committed={showCommitted} />
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => fileInputRef.current?.click()}
          disabled={local.kind === "validating" || local.kind === "uploading"}
        >
          <Upload className="h-3 w-3 mr-1" />
          Choose file
        </Button>
        <span className="text-xs text-muted-foreground truncate">
          or drag a file here
        </span>
      </div>

      <SlotMessage local={local} state={state} />
    </div>
  );
}

function SlotStatusIcon({
  local,
  committed,
}: {
  local: LocalState;
  committed: boolean;
}) {
  if (local.kind === "schema-error" || local.kind === "server-error") {
    return <XCircle className="h-4 w-4 text-destructive" aria-label="Error" />;
  }
  if (local.kind === "validating" || local.kind === "uploading") {
    return <FileWarning className="h-4 w-4 text-muted-foreground animate-pulse" />;
  }
  if (local.kind === "uploaded" || committed) {
    return <CheckCircle2 className="h-4 w-4 text-primary" aria-label="OK" />;
  }
  return null;
}

function SlotMessage({ local, state }: { local: LocalState; state: SlotState }) {
  switch (local.kind) {
    case "idle":
      if (state.filled && state.stats) {
        return (
          <p className="text-xs text-muted-foreground">
            <span className="text-primary">✓ Loaded</span> · {state.stats.count} entries
          </p>
        );
      }
      return <p className="text-xs text-muted-foreground">— empty —</p>;
    case "validating":
      return <p className="text-xs text-muted-foreground">Validating {local.filename}...</p>;
    case "schema-error":
      return (
        <p className="text-xs text-destructive break-words">
          {local.filename}: {local.message}
        </p>
      );
    case "uploading":
      return <p className="text-xs text-muted-foreground">Uploading {local.filename}...</p>;
    case "server-error":
      return (
        <p className="text-xs text-destructive break-words">
          {local.filename}: {local.message}
        </p>
      );
    case "uploaded":
      return (
        <p className="text-xs">
          <span className="text-primary">✓ Uploaded</span> {local.filename} · {local.count} entries
        </p>
      );
  }
}

function extractServerMessage(err: unknown): string {
  if (err && typeof err === "object" && "body" in err) {
    const body = (err as { body: unknown }).body;
    if (body && typeof body === "object" && "error" in body) {
      const inner = (body as { error: { message?: string } }).error;
      if (inner?.message) return inner.message;
    }
  }
  return err instanceof Error ? err.message : "Upload failed";
}
```

- [x] **Step 2: Commit**

```bash
git add web/
git commit -m "feat(web/acg): FileSlot component (validate + upload one slot)"
```

---

### Task 4.10: ConsistencyResult component

**Files:**
- Create: `web/src/modes/acg/components/start/ConsistencyResult.tsx`

- [x] **Step 1: Create**

```tsx
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ConsistencyResult as Result } from "@/modes/acg/lib/schemas";

interface Props {
  result: Result | null;
}

/** Render the cross-file consistency report. Empty when not yet computed. */
export function ConsistencyResult({ result }: Props) {
  if (result === null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            Cross-file consistency
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Will run automatically once all 4 slots are filled.
          </p>
        </CardContent>
      </Card>
    );
  }

  const errors = result.issues.filter((i) => i.severity === "error");
  const warnings = result.issues.filter((i) => i.severity === "warning");

  return (
    <Card className={result.ok ? "border-primary" : "border-destructive"}>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2">
          {result.ok ? (
            <>
              <CheckCircle2 className="h-4 w-4 text-primary" />
              Cross-file consistency: passed
            </>
          ) : (
            <>
              <XCircle className="h-4 w-4 text-destructive" />
              Cross-file consistency: {errors.length} error
              {errors.length === 1 ? "" : "s"}
            </>
          )}
        </CardTitle>
      </CardHeader>
      {(errors.length > 0 || warnings.length > 0) && (
        <CardContent className="space-y-3">
          {errors.length > 0 && (
            <ul className="space-y-1 text-sm">
              {errors.map((issue, idx) => (
                <li
                  key={`err-${idx}`}
                  className="flex items-start gap-2 text-destructive"
                >
                  <XCircle className="h-3 w-3 mt-1 shrink-0" />
                  <span>{issue.message}</span>
                </li>
              ))}
            </ul>
          )}
          {warnings.length > 0 && (
            <div>
              <p className="text-xs uppercase tracking-wider text-muted-foreground mb-1">
                Warnings
              </p>
              <ul className="space-y-1 text-sm">
                {warnings.map((issue, idx) => (
                  <li
                    key={`warn-${idx}`}
                    className="flex items-start gap-2 text-muted-foreground"
                  >
                    <AlertTriangle className="h-3 w-3 mt-1 shrink-0" />
                    <span>{issue.message}</span>
                    <Badge variant="secondary" className="ml-auto text-xs">
                      info
                    </Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
```

- [x] **Step 2: Commit**

```bash
git add web/
git commit -m "feat(web/acg): ConsistencyResult component"
```

---

### Task 4.11: FileDropZone (4-slot grid + reset)

**Files:**
- Create: `web/src/modes/acg/components/start/FileDropZone.tsx`

- [x] **Step 1: Create**

```tsx
import { Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useDataset, useResetDataset } from "@/modes/acg/lib/api";
import { SLOT_NAMES, type SlotName } from "@/modes/acg/lib/schemas";
import { FileSlot } from "./FileSlot";
import { ConsistencyResult } from "./ConsistencyResult";

/**
 * The 4-slot upload area + reset + consistency display.
 *
 * Reads dataset state from the server (TanStack Query), so any per-slot upload
 * automatically updates the rest of the UI through cache invalidation.
 */
export function FileDropZone() {
  const dataset = useDataset();
  const reset = useResetDataset();

  if (dataset.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading dataset state...
      </div>
    );
  }
  if (dataset.error) {
    return (
      <div className="rounded-lg border border-destructive bg-card p-4 text-sm text-destructive">
        Failed to load dataset state: {dataset.error.message}
      </div>
    );
  }

  const status = dataset.data!;
  const anyFilled = SLOT_NAMES.some((slot) => status.slots[slot].filled);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Upload network data</h3>
        {anyFilled && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => reset.mutate()}
            disabled={reset.isPending}
          >
            <RefreshCw className="h-3 w-3 mr-1" />
            Reset all
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {SLOT_NAMES.map((slot: SlotName) => (
          <FileSlot key={slot} slot={slot} state={status.slots[slot]} />
        ))}
      </div>

      <ConsistencyResult result={status.consistency} />
    </div>
  );
}
```

- [x] **Step 2: Commit**

```bash
git add web/
git commit -m "feat(web/acg): FileDropZone — 4-slot grid + reset + consistency"
```

---

### Task 4.12: DatasetSummary card (post-upload state)

**Files:**
- Create: `web/src/modes/acg/components/start/DatasetSummary.tsx`

- [x] **Step 1: Create**

```tsx
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DatasetStatus } from "@/modes/acg/lib/schemas";

interface Props {
  status: DatasetStatus;
}

/**
 * Shown when all 4 slots are filled. Acts as a placeholder for the graph
 * preview (Plan 2b) and the PDDL generation step (Plan 2b).
 */
export function DatasetSummary({ status }: Props) {
  const totals = {
    nodes: status.slots.nodes.stats?.count ?? 0,
    edges: status.slots.edges.stats?.count ?? 0,
    cves: status.slots.cves.stats?.count ?? 0,
    cve_in_node: status.slots.cve_in_node.stats?.count ?? 0,
  };
  return (
    <Card className="border-primary">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          Dataset loaded
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
          <Stat label="Nodes" value={totals.nodes} />
          <Stat label="Edges" value={totals.edges} />
          <Stat label="CVEs" value={totals.cves} />
          <Stat label="CVE links" value={totals.cve_in_node} />
        </dl>
        <p className="text-xs text-muted-foreground">
          Graph preview and PDDL generation are added in the next slice.
        </p>
        <Button disabled variant="outline">
          Continue (disabled — coming in Plan 2b)
        </Button>
      </CardContent>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-muted-foreground">
        {label}
      </dt>
      <dd className="text-xl font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
```

- [x] **Step 2: Commit**

```bash
git add web/
git commit -m "feat(web/acg): DatasetSummary card (shown after all 4 slots filled)"
```

---

### Task 4.13: Wire Start page to render FileDropZone

**Files:**
- Modify: `web/src/modes/acg/pages/Start.tsx`

- [x] **Step 1: Replace `web/src/modes/acg/pages/Start.tsx`**

```tsx
import { useState } from "react";
import { ArrowLeft } from "lucide-react";
import { ModeSelector } from "@/modes/acg/components/start/ModeSelector";
import { SourcePicker, type DataSource } from "@/modes/acg/components/start/SourcePicker";
import { FileDropZone } from "@/modes/acg/components/start/FileDropZone";
import { DatasetSummary } from "@/modes/acg/components/start/DatasetSummary";
import { useDataset } from "@/modes/acg/lib/api";
import { SLOT_NAMES } from "@/modes/acg/lib/schemas";

/**
 * ACG Start page.
 *
 * Plan 2a scope: Mode selector + Source picker + 4-slot uploader (or example
 * placeholder) + DatasetSummary once everything is loaded. Graph preview and
 * PDDL generation arrive in Plan 2b.
 */
export default function StartPage() {
  const [source, setSource] = useState<DataSource | null>(null);
  const dataset = useDataset();

  const allFilled =
    dataset.data !== undefined &&
    SLOT_NAMES.every((s) => dataset.data!.slots[s].filled);

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Start</h1>
        <p className="text-sm text-muted-foreground">
          Pick a mode and a data source to begin a new analysis.
        </p>
      </header>

      <ModeSelector selected="acg" />

      {source === null ? (
        <SourcePicker selected={source} onSelect={setSource} />
      ) : source === "new" ? (
        <SectionWithChangeBack onChangeSource={() => setSource(null)}>
          <FileDropZone />
        </SectionWithChangeBack>
      ) : (
        <SectionWithChangeBack onChangeSource={() => setSource(null)}>
          <ExamplePlaceholder />
        </SectionWithChangeBack>
      )}

      {allFilled && dataset.data && <DatasetSummary status={dataset.data} />}
    </div>
  );
}

function SectionWithChangeBack({
  children,
  onChangeSource,
}: {
  children: React.ReactNode;
  onChangeSource: () => void;
}) {
  return (
    <section className="space-y-4">
      <button
        type="button"
        onClick={onChangeSource}
        className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1"
      >
        <ArrowLeft className="h-3 w-3" />
        Change source
      </button>
      {children}
    </section>
  );
}

function ExamplePlaceholder() {
  return (
    <div className="rounded-lg border bg-card p-6 space-y-2">
      <h3 className="text-base font-medium">Use Example Data</h3>
      <p className="text-sm text-muted-foreground">
        The bundled-example loader lands in Slice 5 of this plan.
      </p>
    </div>
  );
}
```

- [x] **Step 2: Verify build**

```bash
cd web && npm run build && cd ..
```

- [x] **Step 3: Commit**

```bash
git add web/
git commit -m "feat(web/acg): Start page renders FileDropZone for 'new' source"
```

---

### Task 4.14: Sidebar dataset-status panel reads server state

**Files:**
- Modify: `web/src/components/shared/Sidebar.tsx`

- [x] **Step 1: Read the current file**

```bash
cat web/src/components/shared/Sidebar.tsx
```

- [x] **Step 2: Replace the bottom dataset block**

In `web/src/components/shared/Sidebar.tsx`, replace the existing dataset div:

```tsx
      <div className="px-3 py-3 border-t text-xs text-muted-foreground">
        <p className="uppercase tracking-wider mb-1">Dataset</p>
        <p>No dataset loaded</p>
      </div>
```

with the live version (also add the import at the top of the file):

```tsx
      <DatasetFooter />
```

And before the existing `function ActiveNavItem(...)`, add:

```tsx
function DatasetFooter() {
  const dataset = useDataset();
  return (
    <div className="px-3 py-3 border-t text-xs text-muted-foreground">
      <p className="uppercase tracking-wider mb-1">Dataset</p>
      <DatasetFooterBody />
    </div>
  );

  function DatasetFooterBody() {
    if (dataset.isLoading) return <p>Loading...</p>;
    if (dataset.error) return <p className="text-destructive">Unavailable</p>;
    const status = dataset.data!;
    const filled = (Object.values(status.slots) as { filled: boolean }[]).filter(
      (s) => s.filled,
    ).length;
    if (filled === 0) return <p>No dataset loaded</p>;
    if (filled < 4) return <p>{filled} of 4 files loaded</p>;
    return (
      <>
        <p className="text-primary">All 4 files loaded</p>
        {status.consistency && !status.consistency.ok && (
          <p className="text-destructive">Consistency: failing</p>
        )}
      </>
    );
  }
}
```

Add the import at the top with the other imports:

```tsx
import { useDataset } from "@/modes/acg/lib/api";
```

- [x] **Step 3: Verify build**

```bash
cd web && npm run build && cd ..
```

- [x] **Step 4: Commit**

```bash
git add web/src/components/shared/Sidebar.tsx
git commit -m "feat(web/acg): Sidebar dataset panel reads live status"
```

---

### Task 4.15: FileSlot test (happy + schema-error path)

**Files:**
- Create: `web/src/modes/acg/components/start/FileSlot.test.tsx`

- [x] **Step 1: Create the test**

```tsx
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FileSlot } from "./FileSlot";

// Stub global fetch — FileSlot's upload mutation calls window.fetch directly.
const mockFetch = vi.fn();
beforeEach(() => {
  mockFetch.mockReset();
  vi.stubGlobal("fetch", mockFetch);
});

function renderWithClient(ui: React.ReactNode) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const validNodes = JSON.stringify({
  n0: { name: "A", IP: "1.1.1.1", location: "external", internet: "yes", label: "0" },
});

const invalidNodes = JSON.stringify([{ id: "n0" }]); // array, not object → schema fails

function jsonFile(name: string, body: string): File {
  return new File([body], name, { type: "application/json" });
}

describe("FileSlot", () => {
  it("uploads and reports the saved entry count on success", async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: true,
          slot: "nodes",
          saved_as: "node-data.json",
          stats: { count: 1, saved_as: "node-data.json" },
          dataset: {
            slots: {
              nodes: { filled: true, stats: { count: 1, saved_as: "node-data.json" } },
              edges: { filled: false, stats: null },
              cves: { filled: false, stats: null },
              cve_in_node: { filled: false, stats: null },
            },
            consistency: null,
            pddl_ready: false,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    renderWithClient(
      <FileSlot slot="nodes" state={{ filled: false, stats: null }} />,
    );
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, jsonFile("custom-name.json", validNodes));

    await waitFor(() =>
      expect(screen.getByText(/Uploaded/)).toBeInTheDocument(),
    );
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch.mock.calls[0][0]).toBe("/api/acg/upload/nodes");
  });

  it("blocks bad-shape files at the client without hitting the server", async () => {
    renderWithClient(
      <FileSlot slot="nodes" state={{ filled: false, stats: null }} />,
    );
    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    await userEvent.upload(input, jsonFile("wrong.json", invalidNodes));

    await waitFor(() =>
      expect(screen.getByText(/wrong\.json:/)).toBeInTheDocument(),
    );
    // Schema error => server never called.
    expect(mockFetch).not.toHaveBeenCalled();
  });

  it("renders the persisted state when state.filled=true and idle", () => {
    renderWithClient(
      <FileSlot
        slot="nodes"
        state={{ filled: true, stats: { count: 14, saved_as: "node-data.json" } }}
      />,
    );
    expect(screen.getByText(/Loaded/)).toBeInTheDocument();
    expect(screen.getByText(/14 entries/)).toBeInTheDocument();
  });
});
```

- [x] **Step 2: Run tests**

```bash
cd web && npm test
```
Expected: 3 ThemeProvider + 3 SourcePicker + 3 FileSlot = **9 tests pass**.

- [x] **Step 3: Commit**

```bash
cd ..
git add web/
git commit -m "test(web/acg): FileSlot — happy upload + schema-error short-circuit + persisted state"
```

---

### Task 4.16: Slice 4 end-to-end smoke test

- [x] **Step 1: Boot the stack**

```bash
./start.sh &
sleep 8
```

- [x] **Step 2: Verify in browser**

Visit `http://localhost:5173/`. The page should redirect to `/acg`. Click "New Network Data" → "Choose". The 4-slot grid appears. Drag `input_data/node-data.json` onto the "Network Nodes" slot — it shows ✓ Uploaded and the count. Repeat for the other three files. Once all four are filled, the "Cross-file consistency" card flips to ✓ passed and the "Dataset loaded" summary card appears with totals. Reload the page — the same state rehydrates from `GET /api/acg/dataset`. Click "Reset all" — slots clear.

- [x] **Step 3: Stop the stack**

```bash
kill %1 || true
```

- [x] **Step 4: Confirm git is clean (only legacy noise unstaged)**

```bash
git status --short | grep -vE '^\s*(M|\?\?) (Backend/|Logs/|docs/superpowers/plans/2026-04-29-iexam-phase-1\.md|web/tsconfig\.tsbuildinfo)'
```
Expected: empty output (no unexpected unstaged changes).

If something is unstaged that shouldn't be, investigate and either commit it under the correct task or stash.

---

## Slice 5 — Example Loader

End state: Picking "Use Example Data" on the Start page reveals a list of bundled examples. For now there's exactly one: "Test Network." Selecting it loads all 4 files into `Backend/pages/data/` and the page transitions to the same "Dataset loaded" summary as the upload flow.

### Task 5.1: Migrate sample data into `input_data/test-network/`

**Files:**
- Move: `input_data/{node-data,connectivity-edge,cve-data,cve-in-node}.json` → `input_data/test-network/`
- Create: `input_data/test-network/manifest.json`

- [x] **Step 1: Create the subdirectory and move files**

```bash
cd /Users/rakeshpodder/Documents/GitHub/iEXAM-Toolset
mkdir -p input_data/test-network
git mv input_data/node-data.json        input_data/test-network/node-data.json
git mv input_data/connectivity-edge.json input_data/test-network/connectivity-edge.json
git mv input_data/cve-data.json         input_data/test-network/cve-data.json
git mv input_data/cve-in-node.json      input_data/test-network/cve-in-node.json
```

- [x] **Step 2: Create `input_data/test-network/manifest.json`**

```json
{
  "name": "test-network",
  "label": "Test Network",
  "description": "A small example network with 14 nodes, 36 edges, and 14 CVE annotations — useful for testing and demos.",
  "files": {
    "nodes": "node-data.json",
    "edges": "connectivity-edge.json",
    "cves": "cve-data.json",
    "cve_in_node": "cve-in-node.json"
  }
}
```

- [x] **Step 3: Commit**

```bash
git add input_data/
git commit -m "chore(input_data): migrate sample dataset into test-network/ with manifest"
```

---

### Task 5.2: example_service

**Files:**
- Create: `api/services/acg/example_service.py`
- Modify: `api/schemas/acg/start.py` (add `ExampleManifest`, `ExamplesList`)

- [x] **Step 1: Add manifest models** — append to `api/schemas/acg/start.py`:

```python
class ExampleManifest(BaseModel):
    """Lightweight description of a bundled example dataset."""

    name: str
    label: str
    description: str


class ExamplesList(BaseModel):
    items: list[ExampleManifest]
```

- [x] **Step 2: Create `api/services/acg/example_service.py`**

```python
"""Bundled-example discovery and loading.

Each example lives in a subdirectory of `input_data/` containing a
`manifest.json` plus the four canonical JSON files. Example names are the
directory names (URL-safe).
"""
from __future__ import annotations

import json
import shutil
from pathlib import Path

from api.core.config import INPUT_DATA_DIR
from api.core.errors import NotFoundError
from api.schemas.acg.start import (
    CANONICAL_FILENAMES,
    SLOT_NAMES,
    ExampleManifest,
    ExamplesList,
)
from api.services.acg import dataset_service


def list_examples() -> ExamplesList:
    """Discover bundled examples by scanning `input_data/` for manifest files."""
    items: list[ExampleManifest] = []
    if not INPUT_DATA_DIR.exists():
        return ExamplesList(items=items)
    for entry in sorted(INPUT_DATA_DIR.iterdir()):
        manifest_path = entry / "manifest.json"
        if not (entry.is_dir() and manifest_path.exists()):
            continue
        try:
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            items.append(ExampleManifest(
                name=manifest["name"],
                label=manifest["label"],
                description=manifest["description"],
            ))
        except (json.JSONDecodeError, KeyError):
            # Malformed manifest: skip rather than 500. Logged elsewhere.
            continue
    return ExamplesList(items=items)


def load_example(name: str) -> None:
    """Copy the example's 4 canonical files into the active dataset.

    Validates each file via dataset_service before copying. Raises
    NotFoundError if the example doesn't exist.
    """
    example_dir = INPUT_DATA_DIR / name
    manifest_path = example_dir / "manifest.json"
    if not manifest_path.exists():
        raise NotFoundError(
            f"Example '{name}' not found",
            details={"expected_path": str(example_dir)},
        )

    # Reset prior state so partial loads don't leave a Frankenstein dataset.
    dataset_service.reset_dataset()

    for slot in SLOT_NAMES:
        src: Path = example_dir / CANONICAL_FILENAMES[slot]
        if not src.exists():
            raise NotFoundError(
                f"Example '{name}' is missing file '{src.name}'",
                details={"expected_path": str(src)},
            )
        text = src.read_text(encoding="utf-8")
        validated = dataset_service.parse_and_validate(slot, text)
        dataset_service.save_slot(slot, validated)
```

- [x] **Step 3: Sanity-import**

```bash
source .iEXAM/bin/activate
python -c "from api.services.acg.example_service import list_examples, load_example; print(list_examples())"
```
Expected: `items=[ExampleManifest(name='test-network', label='Test Network', description='A small example network...')]`

- [x] **Step 4: Commit**

```bash
git add api/schemas api/services
git commit -m "feat(api/acg): example_service and ExampleManifest schema"
```

---

### Task 5.3: GET /api/acg/examples and POST /api/acg/upload/example/{name}

**Files:**
- Modify: `api/routes/acg/start.py`

- [x] **Step 1: Add the routes** — append to `api/routes/acg/start.py`:

```python
from api.schemas.acg.start import ExamplesList
from api.services.acg import example_service


@router.get("/examples", response_model=ExamplesList)
def list_examples() -> ExamplesList:
    """List bundled example datasets discovered under `input_data/`."""
    return example_service.list_examples()


@router.post("/upload/example/{name}", response_model=DatasetStatus)
def load_example(name: str) -> DatasetStatus:
    """Load a bundled example into the active dataset, replacing prior state."""
    example_service.load_example(name)
    return dataset_service.dataset_status(consistency=_maybe_consistency())
```

- [x] **Step 2: Smoke-test**

```bash
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000 &
sleep 2
curl -s http://127.0.0.1:8000/api/acg/examples | python -m json.tool
curl -s -X POST http://127.0.0.1:8000/api/acg/upload/example/test-network | python -m json.tool
kill %1
```
Expected: examples list shows test-network; load returns a `DatasetStatus` with all 4 slots filled and `consistency.ok = true`.

- [x] **Step 3: Commit**

```bash
git add api/routes/acg/start.py
git commit -m "feat(api/acg): /examples list and /upload/example/{name} routes"
```

---

### Task 5.4: example_service tests

**Files:**
- Create: `api/tests/acg/test_example_service.py`

- [x] **Step 1: Create**

```python
"""example_service unit tests."""
from __future__ import annotations

import json
import shutil
from pathlib import Path

import pytest

from api.core.errors import NotFoundError


@pytest.fixture()
def isolated_examples_dir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    examples = tmp_path / "input_data"
    examples.mkdir()
    from api.core import config as cfg
    monkeypatch.setattr(cfg, "INPUT_DATA_DIR", examples)
    import importlib
    import api.services.acg.example_service as es
    importlib.reload(es)
    yield examples
    importlib.reload(es)


def _seed(
    examples: Path,
    name: str,
    nodes: dict,
    edges: dict,
    cves: dict,
    cve_in_node: dict,
    *,
    label: str | None = None,
) -> Path:
    d = examples / name
    d.mkdir()
    (d / "manifest.json").write_text(json.dumps({
        "name": name,
        "label": label or name,
        "description": "fixture example",
        "files": {
            "nodes": "node-data.json",
            "edges": "connectivity-edge.json",
            "cves": "cve-data.json",
            "cve_in_node": "cve-in-node.json",
        },
    }))
    (d / "node-data.json").write_text(json.dumps(nodes))
    (d / "connectivity-edge.json").write_text(json.dumps(edges))
    (d / "cve-data.json").write_text(json.dumps(cves))
    (d / "cve-in-node.json").write_text(json.dumps(cve_in_node))
    return d


def test_list_examples_finds_seeded_example(
    isolated_examples_dir, isolated_data_dir,
    sample_nodes, sample_edges, sample_cves, sample_cve_in_node,
):
    _seed(isolated_examples_dir, "demo", sample_nodes, sample_edges,
          sample_cves, sample_cve_in_node, label="Demo Net")
    from api.services.acg import example_service
    out = example_service.list_examples()
    names = [e.name for e in out.items]
    labels = [e.label for e in out.items]
    assert "demo" in names
    assert "Demo Net" in labels


def test_list_examples_skips_dirs_without_manifest(isolated_examples_dir, isolated_data_dir):
    (isolated_examples_dir / "no_manifest_here").mkdir()
    from api.services.acg import example_service
    assert example_service.list_examples().items == []


def test_load_example_populates_dataset(
    isolated_examples_dir, isolated_data_dir,
    sample_nodes, sample_edges, sample_cves, sample_cve_in_node,
):
    _seed(isolated_examples_dir, "demo", sample_nodes, sample_edges,
          sample_cves, sample_cve_in_node)
    from api.services.acg import example_service, dataset_service
    example_service.load_example("demo")
    assert dataset_service.all_slots_filled()


def test_load_unknown_example_raises_not_found(isolated_examples_dir, isolated_data_dir):
    from api.services.acg import example_service
    with pytest.raises(NotFoundError):
        example_service.load_example("does-not-exist")


def test_load_example_resets_prior_dataset(
    isolated_examples_dir, isolated_data_dir,
    sample_nodes, sample_edges, sample_cves, sample_cve_in_node,
):
    """Stale state from a different upload must be wiped before the example loads."""
    from api.services.acg import dataset_service, example_service

    # Plant junk in the dataset first.
    dataset_service.save_slot(
        "nodes",
        dataset_service.parse_and_validate("nodes", json.dumps({
            "junk": {"name": "x", "IP": "0.0.0.0", "location": "external",
                     "internet": "no", "label": "9"},
        })),
    )
    assert dataset_service.slot_state("nodes").filled

    _seed(isolated_examples_dir, "demo", sample_nodes, sample_edges,
          sample_cves, sample_cve_in_node)
    example_service.load_example("demo")

    nodes = dataset_service.require_slot("nodes")
    assert "junk" not in nodes
    assert "n0" in nodes
```

- [x] **Step 2: Run tests**

```bash
python -m pytest api/tests -v
```
Expected: 26 (existing) + 5 (example service) = **31 tests pass**.

- [x] **Step 3: Commit**

```bash
git add api/tests
git commit -m "test(api/acg): example_service tests (list + load + reset-prior)"
```

---

### Task 5.5: Frontend hook + ExampleList component

**Files:**
- Modify: `web/src/modes/acg/lib/api.ts`
- Modify: `web/src/modes/acg/lib/schemas.ts`
- Create: `web/src/modes/acg/components/start/ExampleList.tsx`

- [x] **Step 1: Add types to `schemas.ts`** — append before `validateSlotPayload`:

```ts
export interface ExampleManifest {
  name: string;
  label: string;
  description: string;
}

export interface ExamplesList {
  items: ExampleManifest[];
}
```

- [x] **Step 2: Add hooks to `api.ts`** — append after `useResetDataset`:

```ts
import type { ExamplesList } from "./schemas";

export function useExamples() {
  return useQuery<ExamplesList, ApiError>({
    queryKey: ["acg", "examples"],
    queryFn: () => apiFetch<ExamplesList>("/api/acg/examples"),
  });
}

export function useLoadExample() {
  const qc = useQueryClient();
  return useMutation<DatasetStatus, ApiError, string>({
    mutationFn: (name) =>
      apiFetch<DatasetStatus>(`/api/acg/upload/example/${name}`, { method: "POST" }),
    onSuccess: (status) => {
      qc.setQueryData<DatasetStatus>(DATASET_KEY, status);
    },
  });
}
```

(Update the existing `import type` line to also import `ExamplesList` if it isn't already.)

- [x] **Step 3: Create `web/src/modes/acg/components/start/ExampleList.tsx`**

```tsx
import { Loader2, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useExamples, useLoadExample } from "@/modes/acg/lib/api";

/**
 * Picker for bundled examples. Each example is a card with a "Load" button
 * that copies the bundle's 4 JSON files into the active dataset.
 */
export function ExampleList() {
  const examples = useExamples();
  const load = useLoadExample();

  if (examples.isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading examples...
      </div>
    );
  }
  if (examples.error) {
    return (
      <div className="rounded-lg border border-destructive bg-card p-4 text-sm text-destructive">
        Failed to load examples: {examples.error.message}
      </div>
    );
  }

  const items = examples.data?.items ?? [];
  if (items.length === 0) {
    return (
      <div className="rounded-lg border bg-card p-4 text-sm text-muted-foreground">
        No bundled examples available.
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {items.map((ex) => {
        const isLoading = load.isPending && load.variables === ex.name;
        return (
          <Card key={ex.name}>
            <CardHeader className="flex-row items-center gap-2 space-y-0">
              <Package className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">{ex.label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">{ex.description}</p>
              <Button
                onClick={() => load.mutate(ex.name)}
                disabled={isLoading || load.isPending}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" /> Loading...
                  </>
                ) : (
                  "Load"
                )}
              </Button>
              {load.error && load.variables === ex.name && (
                <p className="text-xs text-destructive">
                  Failed to load: {load.error.message}
                </p>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
```

- [x] **Step 4: Commit**

```bash
git add web/
git commit -m "feat(web/acg): ExampleList component + useExamples/useLoadExample hooks"
```

---

### Task 5.6: Wire ExampleList into Start page

**Files:**
- Modify: `web/src/modes/acg/pages/Start.tsx`

- [x] **Step 1: Replace `ExamplePlaceholder()` with the live ExampleList**

In `web/src/modes/acg/pages/Start.tsx`, remove the `ExamplePlaceholder` function and replace its use site with `<ExampleList />`. Top of the file: add the import:

```tsx
import { ExampleList } from "@/modes/acg/components/start/ExampleList";
```

The render branch becomes:

```tsx
      ) : (
        <SectionWithChangeBack onChangeSource={() => setSource(null)}>
          <ExampleList />
        </SectionWithChangeBack>
      )}
```

Delete the now-unused `ExamplePlaceholder` function definition.

- [x] **Step 2: Verify build**

```bash
cd web && npm run build && cd ..
```

- [x] **Step 3: Commit**

```bash
git add web/
git commit -m "feat(web/acg): Start page renders ExampleList for 'example' source"
```

---

### Task 5.7: Slice 5 end-to-end smoke test + final verification

- [x] **Step 1: Boot stack and smoke**

```bash
./start.sh &
sleep 8
```

Browser: visit `http://localhost:5173/`. Click "Use Example Data" → "Choose". The "Test Network" card appears. Click "Load." All 4 slots fill simultaneously, the consistency card flips to ✓ passed, the "Dataset loaded" summary card appears with totals (14 nodes, 36 edges, 14 CVEs, 14 CVE links). Reload — state rehydrates. Click "← Change source" → "Choose" on "New Network Data" → page shows the 4-slot uploader with all slots already filled (since the example is now the active dataset). Click "Reset all" — slots clear. Stop the stack.

```bash
kill %1 || true
```

- [x] **Step 2: Final test counts**

```bash
source .iEXAM/bin/activate
python -m pytest api/tests -v 2>&1 | tail -3
cd web && npm test 2>&1 | tail -5 && cd ..
```
Expected:
- Backend: 31 tests pass.
- Frontend: 9 tests pass (3 ThemeProvider + 3 SourcePicker + 3 FileSlot).

- [x] **Step 3: Update `docs/pages/start.md`** (Plan 2a addendum)

Append to `docs/pages/start.md`:

```markdown

## Plan 2a additions (Slices 4–5)

State (extended):

| State | Description |
|---|---|
| `picking-source` | Mode selector + source picker (Plan 1) |
| `source-new` | 4-slot uploader visible; per-slot validation runs client-side |
| `source-example` | Bundled-example list visible |
| `dataset-loaded` | All 4 slots filled; DatasetSummary card shown; cross-file consistency ran |

Components (additions):
- `FileSlot` — one slot, validates against Zod, uploads to `/api/acg/upload/{slot}`.
- `FileDropZone` — 4-slot grid + reset.
- `ConsistencyResult` — renders the cross-file integrity report.
- `DatasetSummary` — shown when all 4 slots are filled.
- `ExampleList` — picker for bundled examples (Slice 5).

API calls:
- `GET /api/acg/dataset` — current dataset envelope (used by Sidebar + Start page).
- `POST /api/acg/upload/{slot}` — per-slot upload (multipart/form-data).
- `POST /api/acg/dataset/reset` — clear all 4 slots.
- `GET /api/acg/examples` — list bundled examples.
- `POST /api/acg/upload/example/{name}` — load a bundled example.

Filename normalization: every uploaded file is renamed to its canonical name (`node-data.json`, `connectivity-edge.json`, `cve-data.json`, `cve-in-node.json`) when persisted to `Backend/pages/data/`.

Cross-file consistency checks (errors block proceeding):
- Edges reference nodes that exist in `node-data.json`.
- `cve-in-node` keys reference nodes that exist in `node-data.json`.
- `cve-in-node` values reference CVEs that exist in `cve-data.json`.

Cross-file consistency checks (warnings only):
- Orphan CVEs (not referenced by any node).
- Nodes with no CVE entries.

Next plan (Plan 2b) introduces:
- Cytoscape graph preview from the active dataset.
- Explicit "Generate PDDL" with view/download.
- Continue-to-Plan CTA + sidebar Plan-link unlock.
```

- [x] **Step 4: Commit** (committed as 70d5f65)

```bash
git add docs/pages/start.md
git commit -m "docs(start): Plan 2a addendum — upload + example loader sections"
```

- [x] **Step 5: Confirm clean working tree (legacy noise only)**

```bash
git status --short | grep -vE '^\s*(M|\?\?) (Backend/|Logs/|docs/superpowers/plans/2026-04-29-iexam-phase-1\.md|web/tsconfig\.tsbuildinfo)'
```
Expected: empty.

---

## Final Verification (run before declaring Plan 2a done)

- [x] `python -m pytest api/tests -v` → 31 passed.
- [x] `cd web && npm test` → 9 passed.
- [x] `cd web && npm run build` → success, no TS errors.
- [x] `bash -n start.sh` → exit 0.
- [x] `git log --oneline 8f5d243..HEAD | wc -l` → 29 commits (Plan 2a contribution).
- [x] Live browser smoke (steps 4.16 and 5.7) verified manually.

---

## Notes for the Implementer

- **Pydantic v2's RootModel** is used for the 4 file-level schemas because the data shape is `{key: value}`, not `{ "items": [...] }`. `model_validate()` accepts the raw object.
- **CVE record's hyphenated `cve-id` key** is handled via `Field(alias="cve-id")` + `populate_by_name=True`. The same alias is used in the JSON output via `model_dump(by_alias=True)`.
- **DATA_DIR isolation in tests** uses `monkeypatch.setattr` plus `importlib.reload` to refresh `dataset_service`, which captures `DATA_DIR` at import time. This pattern repeats in `example_service` tests.
- **Multipart uploads bypass `apiFetch`** because `apiFetch` forces JSON Content-Type. The mutation in `useUploadSlot` calls `fetch` directly and reuses the same `ApiError` parsing logic.
- **Zod and Pydantic schemas must stay in sync.** A future codegen step (`pydantic2ts` or similar) would automate this; for 4 schemas, manual sync is fine. If you find yourself editing one, edit the other in the same commit.
- **`useDataset` shares one cache key (`["acg", "dataset"]`).** Sidebar, FileDropZone, and Start page all read from it — so a successful upload anywhere updates all consumers without prop drilling.
- **Don't downgrade React or downgrade strict TS.** Both were intentional decisions made during Plan 1 follow-ups.
