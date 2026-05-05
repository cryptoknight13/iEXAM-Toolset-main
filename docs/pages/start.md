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
