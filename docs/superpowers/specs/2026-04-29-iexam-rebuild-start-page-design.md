# iEXAM Rebuild — Start Page Design

**Date:** 2026-04-29
**Scope:** Fresh, page-by-page rebuild of iEXAM. This spec covers the **Start page only** plus the foundational architecture (app shell, project structure, conventions) that all subsequent pages will inherit.
**Supersedes for the rebuild track:** `2026-04-21-iexam-production-roadmap-design.md` and `2026-04-29-iexam-phase-1-design.md` (Phase 1 backend-only refactor) — replaced by an end-to-end fresh build, page by page.

---

## 1. Goals & Constraints

**Goals**
- Professional-grade UI suitable for system administrators (think Grafana / Datadog console feel).
- Codebase structured so any file can be located, read, and modified manually with minimal context.
- Every directory and exported symbol documented.
- Local-only operation for now; Docker / deployment integration deferred.
- Page-by-page delivery — at every checkpoint the app is runnable and demo-able.
- Preserve existing planning logic (`Backend/` PDDL templates and planner binaries) — proven, not rewritten.

**Out of scope**
- Security hardening (deferred).
- Docker / containerization (deferred — to be reintroduced in a later phase).
- RG (Resiliency Graph) and SG (Safety Graph) modes — architecture supports them, but only ACG is implemented now.
- Pages other than Start — each subsequent page gets its own design pass.

---

## 2. Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Frontend framework | React 18 + TypeScript | Type safety catches Phase 0 bug class (contract mismatches) at edit-time |
| Build tool | Vite | CRA is deprecated; Vite is the modern default and what shadcn/ui assumes |
| Styling | Tailwind CSS | Utility-first, professional defaults, easy theming |
| Component library | shadcn/ui | Components live in our repo (no version lock-in), fully editable for manual debugging |
| Forms | react-hook-form + Zod | Typed validation; pairs with shadcn forms |
| Server state | TanStack Query | Caching, refetching, loading/error states |
| Routing | React Router v7 | Already a dependency; no reason to change |
| Backend framework | FastAPI (Python) | Existing stack; reorganized cleanly under `api/` |
| Schema sharing | Pydantic → JSON Schema → TypeScript via `pydantic2ts` | One source of truth; eliminates drift between frontend and backend types |
| Testing (backend) | `pytest` + FastAPI `TestClient` | Standard, low overhead |
| Testing (frontend) | Vitest + React Testing Library | Used selectively, not dogmatically |

---

## 3. Project Structure

```
iEXAM-Toolset/
├── web/                          NEW frontend
│   ├── src/
│   │   ├── app/                  shell, theme + mode providers, router
│   │   ├── modes/
│   │   │   ├── acg/              ACG-mode pages, components, API client
│   │   │   ├── rg/               (placeholder for future)
│   │   │   └── sg/               (placeholder for future)
│   │   ├── components/ui/        shadcn primitives
│   │   ├── components/shared/    cross-mode (Header, Sidebar, ModeBadge, ThemeToggle)
│   │   ├── lib/
│   │   │   ├── api/              base API client, error handling
│   │   │   ├── types/            generated from backend Pydantic schemas
│   │   │   └── utils/
│   │   └── main.tsx
│   ├── public/
│   ├── README.md, vite.config.ts, tailwind.config.ts, tsconfig.json
│
├── api/                          NEW backend
│   ├── main.py                   app factory + router registration
│   ├── routes/
│   │   ├── acg/start.py          Start-page routes
│   │   ├── rg/, sg/              (future)
│   ├── services/acg/             dataset, consistency, pddl, example services
│   ├── schemas/acg/              Pydantic models
│   ├── core/                     config, logging, errors
│   ├── tests/
│   └── README.md
│
├── Backend/                      UNCHANGED (PDDL templates + planner binaries)
├── Frontend/                     LEGACY (reference only, deleted at end of rebuild)
├── Server/                       LEGACY (reference only, deleted at end of rebuild)
├── Logs/log.txt                  unchanged location
├── input_data/                   bundled example datasets
├── docs/
│   ├── architecture/             system overview, data flow
│   ├── pages/start.md            per-page spec
│   └── (existing phase-0/, superpowers/, ...)
└── start.sh                      runs new web/ + api/ in dev mode
```

**Coexistence during rebuild:** new `api/` runs on `:8000`; new `web/` Vite dev server on `:5173` proxies `/api/*` to `:8000`. Legacy `Frontend/` and `Server/` stay in repo for reference but are not started by the new `start.sh`.

---

## 4. Mode Architecture

**Three modes, ACG only enabled now:**
- **ACG** (Attack-Connectivity Graph) — full pipeline implemented
- **RG** (Resiliency Graph) — future, disabled
- **SG** (Safety Graph) — future, disabled

**Mode in URL:** `/acg`, `/acg/plan`, `/acg/metric1`, `/acg/metric2`. Routing model is bookmarkable and isolates modes cleanly.

**Mode-aware shell:** the active sidebar items, the header mode badge, and the routes loaded all derive from the URL segment. Adding a new mode = create `web/src/modes/<mode>/` and `api/routes/<mode>/`; nothing else changes.

**Mode picker:** lives at the top of the Start page. Defaults to ACG. RG and SG cards are visible but disabled with "Coming soon" badge.

---

## 5. App Shell

**Layout:** Top header (~56px) + Left sidebar (~220px, collapsible to ~56px) + Main content area.

**Header:** logo, mode badge with switcher dropdown, breadcrumbs (auto-derived from route), theme toggle, "View Logs" shortcut, settings placeholder.

**Sidebar:** mode label, page nav (Start / Plan / M1 / M2 for ACG), per-item disabled states with tooltips ("Plan requires PDDL generation"), bottom "Dataset status" panel showing current dataset state.

**Theme:** dark default, light toggle, persisted to `localStorage`. Implemented via Tailwind `dark:` variant + shadcn CSS variables. Each mode gets a per-mode accent color for at-a-glance orientation (ACG: cyan).

**Typography:** Inter (sans), JetBrains Mono (code/PDDL/CVE).

**State:**
- Theme + active mode → React Context.
- Server data → TanStack Query.
- Forms → react-hook-form + Zod.

---

## 6. Start Page

**Page model:** single URL (`/acg`) with progressive sections. Each section unlocks once its predecessor completes. No multi-step wizard URLs (refresh-safe).

### Sections

**6.1 Mode selector**
Three cards (ACG selected, RG/SG disabled with "Coming soon" badge). For now ACG is effectively locked — selector exists to establish the visual pattern.

**6.2 Data source picker**
Two cards side-by-side:
- **New Network Data** — reveals 4-slot uploader (§6.3).
- **Use Example Data** — reveals example list (§6.4).
A "← Change source" link lets users switch between flows without losing progress.

**6.3 Upload (when "New Network Data" chosen)**

Strict 4-slot uploader. Each slot accepts exactly one data type:

| Slot | Saved as | Schema (summary) |
|---|---|---|
| ① Network Nodes | `node-data.json` | array of `{id, name?, type?, ...}`, `id` required |
| ② Connectivity Edges | `connectivity-edge.json` | array of `{source, target, ...}` |
| ③ CVE Data | `cve-data.json` | array of `{cve_id, cvss_score, ...}` |
| ④ CVE-in-Node Mapping | `cve-in-node.json` | array of `{node_id, cve_ids: [...]}` |

**Filename normalization:** users may upload files under any name. The backend renames each file to its canonical name when saving to `Backend/pages/data/`. Downstream code only ever sees canonical names.

**Schema validation:**
1. Frontend validates shape with Zod immediately on file drop — instant feedback, no server round-trip.
2. On valid shape, the file is `POST`ed to `/api/acg/upload/{slot}`; the backend re-validates (defense in depth) and saves under the canonical name.
3. On invalid shape, slot turns red with a specific message identifying what was expected.

**Cross-file consistency check** runs once all 4 slots are filled:
- All edge `source`/`target` IDs exist in `node-data`.
- All `cve-in-node` entries reference existing nodes and existing CVEs.
Failures block proceeding and are listed inline.

**6.4 Example loader (when "Use Example Data" chosen)**
List of bundled examples discovered from `input_data/`. For now: one example, "Test Network." Selection copies the 4 files into `Backend/pages/data/` and jumps to the graph preview.

**6.5 Network graph preview**
Renders once data is valid (either path).
- Cytoscape with ELK layout (existing dependency, kept).
- Hover popovers (node ID, type, CVEs).
- Toolbar: zoom, fit-to-view, layout switcher, PNG export.
- Stats row: nodes, edges, CVE count, max severity.
- Skeleton loader while data loads.

**6.6 Generate PDDL**
Explicit user action.
- Card titled "PDDL Files" with a primary `Generate PDDL` button.
- During run: spinner + status line.
- On success: file list with size, `View` (syntax-highlighted modal), `Download` per-file, `Download both as .zip`, `Regenerate` (confirm dialog).
- On error: red banner with stderr excerpt + Retry.

**6.7 Continue CTA**
"Continue to Plan →" appears once PDDL files exist on disk. Sidebar's Plan item also unlocks at this point.

### State machine
```
[no dataset]
  ↓ user picks source
[picking source]
  ↓ uploads OR loads example
[validating]
  ↓ all 4 valid + consistency passes
[graph rendered]
  ↓ user clicks Generate PDDL
[generating PDDL]
  ↓ files written
[ready] → user can Download / View / Continue to Plan
```

### Empty / error / loading states
Designed-in, not afterthoughts. No silent failures. Specific error messages identify the failing slot, file, or check.

---

## 7. Backend `api/` for Start-page Slice

### 7.1 Routes (mounted under `/api/acg`)

| Method | Path | Purpose |
|---|---|---|
| `POST` | `/upload/{slot}` | Upload one file into a named slot. `slot ∈ {nodes, edges, cves, cve_in_node}`. Validates schema, renames to canonical name. |
| `POST` | `/upload/example/{name}` | Load a bundled example. `name="test-network"` for now. |
| `GET` | `/dataset` | Current dataset status: per-slot state, cross-file consistency, `pddl_ready` flag. |
| `POST` | `/dataset/reset` | Clear all 4 files. |
| `POST` | `/pddl/generate` | Trigger PDDL generation. Idempotent — overwrites prior files atomically. |
| `GET` | `/pddl/status` | Generation state: `idle` \| `running` \| `ready` \| `error`. |
| `GET` | `/pddl/files/{name}` | Stream one PDDL file. `?download=1` triggers attachment download. |
| `GET` | `/pddl/files.zip` | Stream both PDDL files as a zip. |
| `GET` | `/graph` | Denormalized graph data for Cytoscape. |
| `GET` | `/events` | SSE stream for graph + dataset status updates. |

### 7.2 Schemas (`api/schemas/acg/start.py`)
Pydantic models for every request and response. Generated to TypeScript via `pydantic2ts` into `web/src/lib/types/api-generated.ts` as part of the build.

### 7.3 Services (`api/services/acg/`)
- `dataset_service` — read/write of the 4 files, schema validation, canonical-filename normalization.
- `consistency_service` — cross-file integrity checks.
- `pddl_service` — wraps the existing PDDL generator (`Backend/pages/_start_i_EXAM/generate_pddl_from_json.py`) via `subprocess.run`; captures stderr, writes atomically (temp → rename).
- `example_service` — discovers and copies bundled examples from `input_data/`.

### 7.4 Cross-cutting (`api/core/`)
- `config.py` — paths, ports, OpenAI key.
- `logging.py` — single logger writing to `Logs/log.txt`.
- `errors.py` — typed exceptions + global FastAPI exception handler returning `{error: {code, message, details}}`. **Errors are non-2xx HTTP statuses.** This closes BUG-API-004.

### 7.5 Phase 0 bugs explicitly closed
- **BUG-API-003 (save-goal contract):** goal endpoint moves to Plan-page slice and ships with shared Pydantic-derived TypeScript types from day one.
- **BUG-API-004 (200-with-error):** global error handler enforces non-2xx for failures.
- Subprocess stderr surfacing eliminates silent PDDL generation failures.

---

## 8. Documentation Plan

- `docs/architecture/overview.md` — system map, mode model, data flow.
- `docs/pages/start.md` — Start-page contract: components, API calls, state, edge cases.
- `web/README.md`, `api/README.md` — dev setup, scripts, conventions.
- TSDoc on every exported function/component.
- Pydantic docstrings on every schema/service.
- Per-folder `README.md` for non-trivial directories explaining purpose.

---

## 9. Testing Plan

- **Backend:** every new route gets at least one happy-path + one error-path `pytest` test using FastAPI `TestClient`. Service-layer unit tests for schema validation, consistency checks, PDDL service.
- **Frontend:** Vitest + RTL set up; used selectively. Tests for API client, schema validation utils, complex components (FileSlot, GoalForm). No snapshot tests of trivial UI.
- **No e2e** in this slice. Playwright deferred to a later phase once the app shell is stable.

---

## 10. Implementation Slices (Start Page)

Each slice ends with a runnable, demo-able state.

1. **Scaffold** — `web/` (Vite+TS+Tailwind+shadcn), `api/` skeleton, updated `start.sh`. `/api/health` returns OK; placeholder page renders.
2. **App shell** — Header, Sidebar (ACG list, items disabled), ThemeProvider, ModeProvider, router with `/acg` route.
3. **Mode + Source picker** — UI only. Picking "Example" or "New" reveals the next section.
4. **Upload slice** — 4-slot uploader, Zod validation, `POST /api/acg/upload/{slot}`, canonical-rename, `GET /api/acg/dataset`, cross-file consistency.
5. **Example loader** — `POST /api/acg/upload/example/test-network` + UI card.
6. **Graph preview** — `GET /api/acg/graph`, Cytoscape render, toolbar, stats, SSE for live updates.
7. **PDDL generate + download** — `POST /api/acg/pddl/generate`, status, file routes, zip route, View modal.
8. **Continue CTA + sidebar unlock** — Plan link enables once PDDL is ready.
9. **Docs + tests pass** — write `docs/pages/start.md`, fill in tests, README polish.

---

## 11. After Start Page

The Plan page (next slice) is its own brainstorming + design pass. It will introduce:
- Goal selector (target node + goal type) — moved from Start.
- Optimal vs. top-K plan controls.
- Plan visualization on the graph.
- Backend routes under `/api/acg/plan/*`.

Subsequent pages (Metric1, Metric2, Logs) follow the same pattern: brainstorm → design → slice list → implement.

---

## 12. Open Items / Deferred

- Security review and hardening.
- Docker / docker-compose.
- RG and SG mode implementations.
- Authentication / multi-user support.
- E2E test harness (Playwright).
- CI pipeline.
