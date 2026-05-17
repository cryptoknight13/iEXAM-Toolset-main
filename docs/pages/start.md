# Start Page

URL: `/acg` (also `/rg`, `/sg` once implemented)

## Purpose

Entry point for an iEXAM session. The user picks an operating mode and chooses how to provide network data, then proceeds through the rest of the ACG pipeline (Plan → Metric 1 → Metric 2).

## State (Plan 1 scope)

| State | Description | Trigger |
|---|---|---|
| `picking-source` | Mode selector visible, source picker visible | Initial load |
| `source-chosen` | Mode selector visible, "next-step placeholder" visible | User clicked "Choose" on a source card |

The "Change source" link returns to `picking-source`. No persistence to backend in Plan 1.

## Components (Plan 1)

- `ModeSelector` — three cards (ACG enabled, RG/SG disabled with "Coming soon").
- `SourcePicker` — two cards ("New Network Data", "Use Example Data").

## API calls (Plan 1)

None on Start page (other than `/api/health` at app boot, owned by `App.tsx`).

## Next plan

The functional Start page (Plan 2) introduces:
- 4-slot uploader with schema validation and canonical-filename normalization.
- Example loader (`input_data/`).
- Cytoscape graph preview.
- Explicit "Generate PDDL" with download / view actions.
- Continue-to-Plan CTA and sidebar unlock.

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
