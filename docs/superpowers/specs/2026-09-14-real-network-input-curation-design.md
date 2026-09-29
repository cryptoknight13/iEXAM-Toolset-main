# Real-network input curation — design

**Date:** 2026-09-14  **Status:** approved

## Problem

`input_data/actual-test-network/` is the new canonical input shape (scanner-derived).
Differences from the hand-written examples:

- `node-data.json`: nodes gain `services[]` (port/protocol/process/binary/product|package/version/important_files).
- `cve-data.json`: records lose `function` (and mostly `struct`); gain `cwes`, `metasploit_modules`,
  `exploit_requirements`, `installed_version`, `driver`, `cause`, `extracted_facts`, `host_checks`.
  `system` becomes a CPE range string (`"debian debian linux 8.0; samba samba >=3.5.0 <4.4.0 …"`).

Both PDDL generators format CVE values straight into object names → `;<>=` leak in →
Fast Downward `Missing ')'` (translate exit 31). Graph detail panel renders nested values as
`[object Object]`. LLM prompts would dump verbose per-host check data.

## Decisions

1. **PDDL objects** come from a curated view: `system` ← `installed_version` (fallback `system`),
   plus `driver`, `cause`, `struct` (and `function` when present, old data). Numbered variants kept.
   All tokens sanitized to `[a-z0-9-]`, ≤ 64 chars.
2. **LLM prompts** see a one-line summary per CVE: id, CVSS, vulnerability, capability,
   installed_version, CWEs, metasploit modules. Nodes: name, IP, location, compact services.
3. **Graph display** shows everything, raw, with a recursive value renderer.
4. `services`, `host_checks`, `extracted_facts`, `exploit_requirements` never reach PDDL.
5. **Node identity** (found during implementation: 7 hosts named `john`). A node's *label* is
   its name when unique, else `name (nid)`; its PDDL *token* is `pddl_token(label)` → `john-n3`.
   Goals, Metric 2 candidates/initial state and graph labels use the label; PDDL objects and
   plan-step parsing use the token. Datasets with unique names are unaffected.

## Components

- `Backend/pages/handler/curate.py` — `pddl_token`, `pddl_cve_fields`, `pddl_cve_values`,
  `node_labels`, `node_tokens`, `node_id_for`, `llm_cve_summary`, `llm_node_summary`.
  Imported by `api/` via `sys.path` insert (precedent: `metric2_service.py`).
- Name→id mappers switched to `curate`: `plan_service` (goals, highlights),
  `metric2_service` (candidates, highlights), `routes/acg/start.py` (graph labels),
  `Backend/pages/handler/generate_{plan,multipleplan}_to_data.py`,
  `Backend/pages/_metric2/generate_{initial,final}_plan_to_data.py`,
  `Backend/pages/_metric2/generate_goal_pddl.py`.
- `api/services/acg/pddl_service.py`, `Backend/pages/_start_i_EXAM/generate_pddl_from_json.py`,
  `Backend/pages/_metric2/build_llm_for_explanations.py` — use `curate`.
- `api/services/acg/llm_service._build_prompt` — use summaries.
- `web/src/modes/acg/components/start/GraphPreview.tsx` — `ValueView` recursive renderer,
  services sub-section.
- `input_data/actual-test-network/manifest.json` — registers the dataset as a loadable example.

## Compatibility

Old datasets must generate byte-identical PDDL (verified by diff on `test-network`).

## Tests

- `api/tests/acg/test_curate.py` — token sanitizing, precedence, old-format equivalence.
- `api/tests/acg/test_pddl_real_network.py` — generate for `test-network` and
  `actual-test-network`; Fast Downward translate exits 0 on both.
