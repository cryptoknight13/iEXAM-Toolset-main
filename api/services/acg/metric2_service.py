"""Metric 2 pipeline: select initial state, prepare files, pick heuristic,
generate options, pick option, stream analyze, continue analysis, read results.

Wraps the existing scripts under Backend/pages/_metric2 and Backend/pages/handler
via subprocess. No FastAPI imports.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Iterator, Literal

from api.core.config import (
    DATA_DIR,
    HANDLER_DIR,
    METRIC2_DIR,
    PLAN_RESULTS_DIR,
    REPO_ROOT,
)
from api.core.errors import (
    InputValidationError,
    Metric2NoOptionsError,
    Metric2PrereqError,
    Metric2ScriptError,
    NotFoundError,
)
from api.services.acg.pddl_service import curate


GOAL_FILE = DATA_DIR / "goal.txt"
NODE_DATA_FILE = DATA_DIR / "node-data.json"
PLAN_JSON = PLAN_RESULTS_DIR / "optimal_plan.json"

M2_DATA_DIR = METRIC2_DIR / "data"
M2_GOAL_FILE = M2_DATA_DIR / "goal.txt"
M2_GRAPH_DIR = METRIC2_DIR / "graphData"
M2_NODE_FILE = M2_GRAPH_DIR / "node-data.json"
M2_EDGE_FILE = M2_GRAPH_DIR / "connectivity-edge.json"
M2_CVE_FILE = M2_GRAPH_DIR / "cve-data.json"
M2_CVE_IN_NODE_FILE = M2_GRAPH_DIR / "cve-in-node.json"
HEURISTIC_FILE = M2_DATA_DIR / "heuristic_option.txt"
PDDL_OPTIONS = M2_DATA_DIR / "pddl_options.txt"
PDDL_OPTIONS_NORMALIZED = M2_DATA_DIR / "pddl_options_normalized.txt"
USER_OPTION = M2_DATA_DIR / "user_selected_option.txt"

PLANS_DIR = METRIC2_DIR / "metric2_output" / "plans"
INITIAL_PLAN_FILE = PLANS_DIR / "initial_plan.txt"
FINAL_PLAN_FILE = PLANS_DIR / "final_plan.txt"
EXPLANATIONS = METRIC2_DIR / "metric2_output" / "results" / "explanations" / "all_explanations.txt"

ANALYZE_STEPS = [
    ("options_main", METRIC2_DIR / "build_metric2_main.py", METRIC2_DIR, True),
    ("options_normalize", HANDLER_DIR / "pddl_option_m2.py", None, False),
]

CONTINUE_STEPS = [
    ("solutions", METRIC2_DIR / "build_solutions_domain.py", METRIC2_DIR, True),
    ("validation", METRIC2_DIR / "build_validation_file.py", METRIC2_DIR, True),
    ("explanations", METRIC2_DIR / "build_llm_for_explanations.py", METRIC2_DIR, True),
]

INITIAL_STATE_STEPS = [
    ("goal_pddl", METRIC2_DIR / "generate_goal_pddl.py", METRIC2_DIR, False),
    ("domain_problem", HANDLER_DIR / "build_metric2_domain_problem.py", None, False),
    ("files", HANDLER_DIR / "build_metric2_files.py", None, False),
    ("initial_plan_only", METRIC2_DIR / "generate_initial_plan_only.py", METRIC2_DIR, False),
]

SUBPROCESS_TIMEOUT = 1800
STDERR_TAIL_BYTES = 4096
LOG_DIR = REPO_ROOT / "Logs"
STEP_LOG_FILE = LOG_DIR / "metric2_step.log"


def _read_goal() -> str:
    if not GOAL_FILE.exists():
        return ""
    return GOAL_FILE.read_text(encoding="utf-8").strip()


def check_prereqs() -> None:
    if not _read_goal():
        raise Metric2PrereqError(
            "Pick a goal on the Plan page first",
            details={"missing": "goal"},
        )
    if not PLAN_JSON.exists():
        raise Metric2PrereqError(
            "Generate an optimal plan first",
            details={"missing": "optimal_plan"},
        )


def _stderr_tail(stderr: str) -> str:
    if not stderr:
        return ""
    encoded = stderr.encode("utf-8", "replace")
    return encoded[-STDERR_TAIL_BYTES:].decode("utf-8", "replace")


def _run_step(
    step: str,
    script: Path,
    cwd: Path | None = None,
    extra_pythonpath: bool = False,
) -> subprocess.CompletedProcess[str]:
    env = os.environ.copy()
    env["PYTHONUNBUFFERED"] = "1"
    if extra_pythonpath:
        existing = env.get("PYTHONPATH", "")
        backend = str(REPO_ROOT / "Backend")
        env["PYTHONPATH"] = f"{backend}{os.pathsep}{existing}" if existing else backend

    LOG_DIR.mkdir(parents=True, exist_ok=True)
    import time as _time
    started = _time.time()
    header = f"\n===== metric2 step '{step}' START {script.name} ts={int(started)} =====\n"
    with STEP_LOG_FILE.open("a", encoding="utf-8") as log:
        log.write(header)
        log.flush()

    stdout_chunks: list[str] = []
    stderr_chunks: list[str] = []
    proc = subprocess.Popen(
        [sys.executable, "-u", str(script)],
        cwd=str(cwd) if cwd else None,
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        bufsize=1,
    )

    import selectors
    sel = selectors.DefaultSelector()
    sel.register(proc.stdout, selectors.EVENT_READ, "stdout")
    sel.register(proc.stderr, selectors.EVENT_READ, "stderr")
    open_streams = 2

    timed_out = False
    log_fh = STEP_LOG_FILE.open("a", encoding="utf-8")
    try:
        while open_streams > 0:
            remaining = SUBPROCESS_TIMEOUT - (_time.time() - started)
            if remaining <= 0:
                timed_out = True
                proc.kill()
                break
            events = sel.select(timeout=min(remaining, 1.0))
            if not events:
                continue
            for key, _mask in events:
                line = key.fileobj.readline()
                if not line:
                    sel.unregister(key.fileobj)
                    open_streams -= 1
                    continue
                stream = key.data
                tagged = f"[{step}:{stream}] {line if line.endswith(chr(10)) else line + chr(10)}"
                log_fh.write(tagged)
                log_fh.flush()
                if stream == "stdout":
                    stdout_chunks.append(line)
                else:
                    stderr_chunks.append(line)
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
    finally:
        log_fh.close()

    returncode = proc.returncode if proc.returncode is not None else -1
    stdout_str = "".join(stdout_chunks)
    stderr_str = "".join(stderr_chunks)
    elapsed = _time.time() - started
    with STEP_LOG_FILE.open("a", encoding="utf-8") as log:
        log.write(
            f"===== metric2 step '{step}' END rc={returncode} elapsed={elapsed:.1f}s timed_out={timed_out} =====\n"
        )

    if timed_out:
        raise Metric2ScriptError(
            f"Metric 2 step '{step}' timed out after {SUBPROCESS_TIMEOUT}s",
            details={"step": step, "error": "timeout"},
        )
    if returncode != 0:
        raise Metric2ScriptError(
            f"Metric 2 step '{step}' exited {returncode}",
            details={
                "step": step,
                "returncode": returncode,
                "stderr_tail": _stderr_tail(stderr_str),
            },
        )
    return subprocess.CompletedProcess(
        args=[sys.executable, str(script)],
        returncode=returncode,
        stdout=stdout_str,
        stderr=stderr_str,
    )


def list_candidates() -> dict[str, Any]:
    """Return all node names excluding the Attacker and the current goal node."""
    check_prereqs()
    if not NODE_DATA_FILE.exists():
        raise NotFoundError("node-data.json not found — upload network first")
    try:
        data = json.loads(NODE_DATA_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        raise NotFoundError(f"node-data.json malformed: {exc}") from exc

    goal = _read_goal()
    labels = curate.node_labels(data)
    nodes: list[str] = []
    for nid, value in data.items():
        if not isinstance(value, dict):
            continue
        name = value.get("name")
        if not isinstance(name, str):
            continue
        if name == "Attacker" or labels[nid] == goal:
            continue
        nodes.append(labels[nid])
    return {"nodes": nodes, "goal": goal or None}


def set_initial_state(node_names: list[str]) -> None:
    check_prereqs()
    cleaned = [n.strip() for n in node_names if n and n.strip()]
    if not cleaned:
        raise InputValidationError("nodes list is empty")

    goal = _read_goal()
    if goal in cleaned:
        raise InputValidationError(
            "Initial state cannot include the goal node",
            details={"goal": goal},
        )

    M2_DATA_DIR.mkdir(parents=True, exist_ok=True)
    M2_GOAL_FILE.write_text("\n".join(cleaned), encoding="utf-8")

    _sync_m2_graph_snapshot()

    for step, script, cwd, pp in INITIAL_STATE_STEPS:
        _run_step(step, script, cwd=cwd, extra_pythonpath=pp)


def _sync_m2_graph_snapshot() -> None:
    """Copy the main network dataset into _metric2/graphData/ so the M2 graph
    endpoint returns the full topology (not just the prior plan-path subset
    that `generate_*_plan_to_data.py` legacy scripts leave behind).
    """
    M2_GRAPH_DIR.mkdir(parents=True, exist_ok=True)
    for fname in (
        "node-data.json",
        "connectivity-edge.json",
        "cve-data.json",
        "cve-in-node.json",
    ):
        src = DATA_DIR / fname
        if src.exists():
            shutil.copy2(src, M2_GRAPH_DIR / fname)


def set_heuristic(choice: Literal["with", "without"]) -> None:
    if choice not in ("with", "without"):
        raise InputValidationError(
            f"Unknown heuristic choice: {choice!r}",
            details={"choice": choice},
        )
    HEURISTIC_FILE.parent.mkdir(parents=True, exist_ok=True)
    HEURISTIC_FILE.write_text("2" if choice == "with" else "1")


def _sse(event: str, data: dict[str, Any]) -> str:
    return f"event: {event}\ndata: {json.dumps(data)}\n\n"


FORBID_DIR = REPO_ROOT / "Backend" / "forbiditerative"


def _clean_forbid_iterative_state() -> None:
    """Remove stale `found_plans/` dirs left behind by previous planner runs.

    ForbidIterative's TopKPlanner.__init__ calls `shutil.rmtree(dest)` on the
    existing `found_plans/done` and races/fails if the directory is in a
    partial state (missing `sas_plan.1`, etc). Wipe both the canonical
    location (Backend/forbiditerative/found_plans) and the repo-root copy
    that leaks when scripts forget to chdir.
    """
    for candidate in (FORBID_DIR / "found_plans", REPO_ROOT / "found_plans"):
        if candidate.exists():
            shutil.rmtree(candidate, ignore_errors=True)


def analyze_stream() -> Iterator[str]:
    """Run Metric 2 analysis: options generation + initial plan."""
    check_prereqs()
    _clean_forbid_iterative_state()
    for step, script, cwd, pp in ANALYZE_STEPS:
        yield _sse("step", {"step": step, "status": "started"})
        try:
            _run_step(step, script, cwd=cwd, extra_pythonpath=pp)
        except Metric2ScriptError as exc:
            details = exc.details or {}
            yield _sse("step", {
                "step": step,
                "status": "error",
                "returncode": details.get("returncode"),
                "stderr_tail": details.get("stderr_tail", ""),
                "error": details.get("error"),
            })
            return
        yield _sse("step", {"step": step, "status": "completed"})
    yield _sse("done", {"done": True})


def generate_options() -> list[dict[str, str]]:
    raw_lines = [
        line.strip()
        for line in PDDL_OPTIONS.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ] if PDDL_OPTIONS.exists() else []
    norm_lines = [
        line.strip()
        for line in PDDL_OPTIONS_NORMALIZED.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ] if PDDL_OPTIONS_NORMALIZED.exists() else []

    if not raw_lines:
        raise Metric2NoOptionsError(
            "Run analysis first to produce options",
            details={"raw_count": 0, "normalized_count": len(norm_lines)},
        )

    pairs: list[dict[str, str]] = []
    for idx, raw in enumerate(raw_lines):
        label = norm_lines[idx] if idx < len(norm_lines) else f"Option {idx + 1}"
        pairs.append({"label": label, "raw": raw})
    return pairs


def set_option(raw: str) -> None:
    raw = raw.strip()
    if not raw:
        raise InputValidationError("raw option is empty")
    if not PDDL_OPTIONS.exists():
        raise InputValidationError(
            "No options have been generated yet",
            details={"hint": "Run analyze first"},
        )
    valid = {
        line.strip()
        for line in PDDL_OPTIONS.read_text(encoding="utf-8").splitlines()
        if line.strip()
    }
    if raw not in valid:
        raise InputValidationError(
            "Selected option is not one of the generated options",
            details={"raw": raw},
        )
    USER_OPTION.parent.mkdir(parents=True, exist_ok=True)
    USER_OPTION.write_text(raw, encoding="utf-8")


def continue_stream() -> Iterator[str]:
    """Run continue-analysis steps after option selection."""
    check_prereqs()
    _clean_forbid_iterative_state()
    if not USER_OPTION.exists():
        yield _sse("step", {
            "step": "prereq",
            "status": "error",
            "error": "no_option_selected",
        })
        return
    for step, script, cwd, pp in CONTINUE_STEPS:
        yield _sse("step", {"step": step, "status": "started"})
        try:
            _run_step(step, script, cwd=cwd, extra_pythonpath=pp)
        except Metric2ScriptError as exc:
            details = exc.details or {}
            yield _sse("step", {
                "step": step,
                "status": "error",
                "returncode": details.get("returncode"),
                "stderr_tail": details.get("stderr_tail", ""),
                "error": details.get("error"),
            })
            return
        yield _sse("step", {"step": step, "status": "completed"})
    yield _sse("done", {"done": True})


_ACTION_RE = re.compile(r"^\s*(\d+)\s*:\s*(\([^)]+\))")
_PLAIN_ACTION_RE = re.compile(r"^\s*(\([^)]+\))")
_COST_RE = re.compile(r";\s*cost\s*=\s*(\d+)", re.IGNORECASE)


def _parse_plan(path: Path) -> tuple[list[dict[str, Any]], int | None]:
    if not path.exists():
        return [], None
    text = path.read_text(encoding="utf-8")
    steps: list[dict[str, Any]] = []
    cost: int | None = None
    idx = 0
    for line in text.splitlines():
        stripped = line.strip()
        if not stripped:
            continue
        if stripped.startswith(";"):
            m_cost = _COST_RE.search(stripped)
            if m_cost:
                try:
                    cost = int(m_cost.group(1))
                except ValueError:
                    pass
            continue
        m_idx = _ACTION_RE.match(line)
        if m_idx:
            steps.append({"index": int(m_idx.group(1)), "action": m_idx.group(2)})
            idx = int(m_idx.group(1)) + 1
            continue
        m_plain = _PLAIN_ACTION_RE.match(line)
        if m_plain:
            steps.append({"index": idx, "action": m_plain.group(1)})
            idx += 1
    return steps, cost


def read_graph() -> dict[str, Any]:
    """Build a Cytoscape-friendly payload from _metric2/graphData/*.json.

    Mirrors api.routes.acg.start.get_graph but reads from the Metric 2
    snapshot directory, which the legacy `set_initial_state` flow refreshes
    after the user picks their initially compromised nodes.
    """
    missing: list[str] = []
    if not M2_NODE_FILE.exists():
        missing.append("node-data.json")
    if not M2_EDGE_FILE.exists():
        missing.append("connectivity-edge.json")
    if not M2_CVE_IN_NODE_FILE.exists():
        missing.append("cve-in-node.json")
    if not M2_CVE_FILE.exists():
        missing.append("cve-data.json")
    if missing:
        raise NotFoundError(
            "Metric 2 graph snapshot is not available yet",
            details={"missing": missing},
        )

    nodes = json.loads(M2_NODE_FILE.read_text(encoding="utf-8"))
    edges = json.loads(M2_EDGE_FILE.read_text(encoding="utf-8"))
    cve_in_node = json.loads(M2_CVE_IN_NODE_FILE.read_text(encoding="utf-8"))
    cves = json.loads(M2_CVE_FILE.read_text(encoding="utf-8"))

    labels = curate.node_labels(nodes)
    graph_nodes = []
    for node_id, attrs in nodes.items():
        graph_nodes.append({
            "id": node_id,
            "label": labels[node_id],
            "is_attacker": node_id == "n0" or attrs.get("name") == "Attacker",
            "cve_count": len(cve_in_node.get(node_id, [])),
            "attrs": attrs,
            "cve_ids": list(cve_in_node.get(node_id, [])),
        })

    graph_edges = []
    attack_edges = []
    for edge_id, pair in edges.items():
        if not isinstance(pair, list) or len(pair) != 2:
            continue
        src, tgt = pair[0], pair[1]
        graph_edges.append({"id": edge_id, "source": src, "target": tgt})
        for cve_id in cve_in_node.get(tgt, []):
            attack_edges.append({
                "id": f"{edge_id}::{cve_id}",
                "source": src,
                "target": tgt,
                "cve_id": cve_id,
            })

    return {
        "nodes": graph_nodes,
        "edges": graph_edges,
        "attack_edges": attack_edges,
        "cves": cves,
    }


_format_for_pddl = curate.pddl_token


def _extract_plan_highlights(plan_actions: list[str]) -> dict[str, list[str]]:
    """Walk PDDL action strings and collect M2 node/edge/cve IDs they touch.

    Mirrors api.services.acg.plan_service._extract_highlights but resolves names
    against the Metric 2 graph snapshot (not the main DATA_DIR).
    """
    nodes: dict[str, Any] = {}
    edges: dict[str, Any] = {}
    cves: dict[str, Any] = {}
    if M2_NODE_FILE.exists():
        nodes = json.loads(M2_NODE_FILE.read_text(encoding="utf-8"))
    if M2_EDGE_FILE.exists():
        edges = json.loads(M2_EDGE_FILE.read_text(encoding="utf-8"))
    if M2_CVE_FILE.exists():
        cves = json.loads(M2_CVE_FILE.read_text(encoding="utf-8"))

    fmt_to_node = {tok: nid for nid, tok in curate.node_tokens(nodes).items()}
    fmt_to_cve = {_format_for_pddl(cid): cid for cid in cves}

    def edge_id_between(src_id: str, tgt_id: str) -> str | None:
        for eid, pair in edges.items():
            if isinstance(pair, list) and len(pair) == 2 and pair[0] == src_id and pair[1] == tgt_id:
                return eid
        return None

    nset: set[str] = {"n0"} if "n0" in nodes else set()
    eset: set[str] = set()
    cset: set[str] = set()

    for raw in plan_actions:
        s = raw.strip()
        if s.startswith("("):
            s = s[1:]
        if s.endswith(")"):
            s = s[:-1]
        head = s.split()[0] if s else ""

        if head.startswith("attacker-has-access-to-"):
            fmt = head[len("attacker-has-access-to-"):]
            nid = fmt_to_node.get(fmt)
            if nid:
                nset.add(nid)
                eid = edge_id_between("n0", nid)
                if eid:
                    eset.add(eid)
            continue

        if head.startswith("attacker-exploit-"):
            rest = head[len("attacker-exploit-"):]
            marker = "-to-compromise-"
            if marker not in rest:
                continue
            cve_fmt, tail = rest.split(marker, 1)
            cve_id = fmt_to_cve.get(cve_fmt)
            if cve_id:
                cset.add(cve_id)
            if "-via-" in tail:
                tgt_fmt, src_fmt = tail.rsplit("-via-", 1)
                tgt_id = fmt_to_node.get(tgt_fmt)
                src_id = fmt_to_node.get(src_fmt)
                if tgt_id:
                    nset.add(tgt_id)
                if src_id:
                    nset.add(src_id)
                if tgt_id and src_id:
                    eid = edge_id_between(src_id, tgt_id)
                    if eid:
                        eset.add(eid)
            else:
                tgt_id = fmt_to_node.get(tail)
                if tgt_id:
                    nset.add(tgt_id)
                    eid = edge_id_between("n0", tgt_id)
                    if eid:
                        eset.add(eid)

    return {
        "node_ids": sorted(nset),
        "edge_ids": sorted(eset),
        "cve_ids": sorted(cset),
    }


def _is_displayable_action(action: str) -> bool:
    """Filter `(flip)`/`(flip )` actions from displayed plan steps. Raw plan
    file stays untouched for downstream scripts. `init_change_*` actions are
    kept so the user can see the initial-state assignments.
    """
    stripped = action.strip()
    if stripped in ("(flip)", "(flip )"):
        return False
    if stripped.startswith("("):
        inner = stripped[1:].strip()
        if inner.startswith("flip"):
            return False
    return True


def read_initial_plan() -> dict[str, Any]:
    if not INITIAL_PLAN_FILE.exists():
        raise NotFoundError(
            "Initial plan not generated yet",
            details={"hint": "Save initial state first"},
        )
    steps, cost = _parse_plan(INITIAL_PLAN_FILE)
    displayable = [step for step in steps if _is_displayable_action(step["action"])]
    highlights = _extract_plan_highlights([s["action"] for s in displayable])
    return {
        "steps": displayable,
        "cost": cost,
        "highlights": highlights,
    }


INITIAL_PLAN_EXPLANATION = METRIC2_DIR / "metric2_output" / "results" / "explanations" / "initial_plan_explanation.txt"


def explain_initial_plan() -> str:
    """Generate a natural-language explanation of the initial plan via NVIDIA
    LLM (same client used for the Metric 1 / options pipelines).
    """
    if not INITIAL_PLAN_FILE.exists():
        raise NotFoundError("Initial plan not generated yet")
    # Same prompt as the Plan / Metric 1 page explanation (numbered
    # per-step paragraphs with node + CVE context) so both read alike.
    from api.services.acg.llm_service import _build_prompt

    plan = read_initial_plan()
    prompt = _build_prompt({
        "steps": [s["action"].strip("()") for s in plan["steps"]],
        "highlights": plan["highlights"],
    })

    try:
        from Backend.pages.handler.build_api import (  # type: ignore
            DEFAULT_EXPLANATION_MODEL,
            _build_client,
            _stream_completion,
        )
    except Exception:
        sys.path.insert(0, str(REPO_ROOT / "Backend" / "pages" / "handler"))
        from build_api import (  # type: ignore
            DEFAULT_EXPLANATION_MODEL,
            _build_client,
            _stream_completion,
        )

    explanation = _stream_completion(
        _build_client(),
        model=os.environ.get("LLM_MODEL", DEFAULT_EXPLANATION_MODEL),
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        top_p=0.95,
        max_tokens=4096,
        stream=True,
        extra_body={
            "reasoning_effort": "low",
            "chat_template_kwargs": {"enable_thinking": False},
        },
    )
    INITIAL_PLAN_EXPLANATION.parent.mkdir(parents=True, exist_ok=True)
    INITIAL_PLAN_EXPLANATION.write_text(explanation, encoding="utf-8")
    return explanation


def read_results() -> dict[str, Any]:
    explanation = ""
    if EXPLANATIONS.exists():
        explanation = EXPLANATIONS.read_text(encoding="utf-8").strip()
    initial_plan, initial_cost = _parse_plan(INITIAL_PLAN_FILE)
    final_plan, final_cost = _parse_plan(FINAL_PLAN_FILE)
    if not explanation and not initial_plan and not final_plan:
        raise NotFoundError("No Metric 2 results yet")
    initial_displayable = [s for s in initial_plan if _is_displayable_action(s["action"])]
    final_displayable = [s for s in final_plan if _is_displayable_action(s["action"])]
    initial_highlights = _extract_plan_highlights([s["action"] for s in initial_displayable])
    final_highlights = _extract_plan_highlights([s["action"] for s in final_displayable])
    return {
        "explanation": explanation,
        "initial_plan": initial_displayable,
        "final_plan": final_displayable,
        "initial_cost": initial_cost,
        "final_cost": final_cost,
        "initial_highlights": initial_highlights,
        "final_highlights": final_highlights,
    }
