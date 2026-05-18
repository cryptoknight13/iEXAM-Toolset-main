"""LLM-backed plan explanation via NVIDIA NIM (OpenAI-compatible endpoint).

Defaults to `nvidia/nemotron-3-nano-30b-a3b` and streams with reasoning enabled;
both the reasoning trace and the final assistant text are persisted to disk so
repeat fetches don't re-bill the API.
"""
from __future__ import annotations

import json
import os

from api.core.errors import InputValidationError, NotFoundError
from api.services.acg import dataset_service, plan_service

EXPLANATION_FILE = plan_service.EXPLANATION_FILE

DEFAULT_BASE_URL = "https://integrate.api.nvidia.com/v1"
DEFAULT_MODEL = "nvidia/nemotron-3-nano-30b-a3b"
MAX_OUTPUT_TOKENS = 16384


class LLMNotConfigured(InputValidationError):
    """API key missing — surfaced to the UI."""

    def __init__(self) -> None:
        super().__init__(
            "LLM API key is not configured on the server",
            details={
                "hint": (
                    "Set NVIDIA_API_KEY (or OPENAI_API_KEY) in .env, then "
                    "restart start.sh and retry."
                ),
            },
        )


def _resolve_credentials() -> tuple[str, str, str]:
    base_url = os.environ.get("LLM_BASE_URL", DEFAULT_BASE_URL)
    model = os.environ.get("LLM_MODEL", DEFAULT_MODEL)
    api_key = (
        os.environ.get("NVIDIA_API_KEY")
        or os.environ.get("OPENAI_API_KEY")
        or os.environ.get("LLM_API_KEY")
    )
    if not api_key:
        raise LLMNotConfigured()
    return base_url, model, api_key


def _build_prompt(plan: dict) -> str:
    nodes = dataset_service.read_slot("nodes") or {}
    cves = dataset_service.read_slot("cves") or {}

    node_lines = [
        f"  - {nid}: {a.get('name')} (IP {a.get('IP')}, {a.get('location')})"
        for nid, a in nodes.items()
    ]
    used_cves = plan.get("highlights", {}).get("cve_ids", [])
    cve_lines = []
    for cid in used_cves:
        c = cves.get(cid, {})
        cve_lines.append(
            f"  - {cid} (CVSS {c.get('cvss_score', '?')}): "
            f"{c.get('vulnerability') or c.get('capability') or ''}"
        )

    return (
        "You are a network security analyst. Explain the following attack plan "
        "in clear, plain English for a non-PDDL audience. Walk through each step "
        "in order, naming the source node, target node, and CVE involved. End "
        "with one short paragraph on overall risk and possible mitigations.\n\n"
        f"Goal: compromise {plan.get('goal')}\n"
        f"Plan cost: {plan.get('cost')}  steps: {plan.get('step_count')}\n\n"
        "Network nodes:\n" + "\n".join(node_lines) + "\n\n"
        "CVEs referenced:\n" + ("\n".join(cve_lines) or "  (none)") + "\n\n"
        "Plan steps (PDDL grounded actions):\n"
        + "\n".join(f"  {i + 1}. {s}" for i, s in enumerate(plan.get("steps", [])))
    )


def _stream_completion(client, model: str, prompt: str) -> tuple[str, str]:
    """Stream a chat completion; return (final_text, reasoning_trace)."""
    completion = client.chat.completions.create(
        model=model,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,
        top_p=1,
        max_tokens=MAX_OUTPUT_TOKENS,
        extra_body={
            "reasoning_budget": MAX_OUTPUT_TOKENS,
            "chat_template_kwargs": {"enable_thinking": True},
        },
        stream=True,
    )
    text_parts: list[str] = []
    reasoning_parts: list[str] = []
    for chunk in completion:
        if not chunk.choices:
            continue
        delta = chunk.choices[0].delta
        reasoning = getattr(delta, "reasoning_content", None)
        if reasoning:
            reasoning_parts.append(reasoning)
        if delta.content:
            text_parts.append(delta.content)
    return "".join(text_parts).strip(), "".join(reasoning_parts).strip()


def generate_explanation(force: bool = False) -> dict:
    plan = plan_service.get_last_plan()
    if plan is None:
        raise NotFoundError("Run the planner first")

    if not force and EXPLANATION_FILE.exists():
        try:
            payload = json.loads(EXPLANATION_FILE.read_text(encoding="utf-8"))
            if payload.get("goal") == plan.get("goal") and payload.get("text"):
                return {
                    "text": payload["text"],
                    "model": payload.get("model"),
                    "cached": True,
                }
        except (json.JSONDecodeError, OSError):
            pass

    base_url, model, api_key = _resolve_credentials()

    try:
        from openai import OpenAI  # type: ignore
    except ImportError as exc:
        raise InputValidationError("openai package not installed") from exc

    client = OpenAI(base_url=base_url, api_key=api_key)
    prompt = _build_prompt(plan)
    text, reasoning = _stream_completion(client, model, prompt)
    if not text:
        raise InputValidationError("LLM returned an empty response")

    EXPLANATION_FILE.parent.mkdir(parents=True, exist_ok=True)
    EXPLANATION_FILE.write_text(
        json.dumps(
            {
                "goal": plan.get("goal"),
                "model": model,
                "text": text,
                "reasoning": reasoning,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    return {"text": text, "model": model, "cached": False}


def get_cached_explanation() -> dict | None:
    plan = plan_service.get_last_plan()
    if plan is None or not EXPLANATION_FILE.exists():
        return None
    try:
        payload = json.loads(EXPLANATION_FILE.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return None
    if payload.get("goal") != plan.get("goal") or not payload.get("text"):
        return None
    return {"text": payload["text"], "model": payload.get("model"), "cached": True}


def _topk_cache_path(index: int):
    from api.services.acg import topk_service
    return topk_service.EXPLANATIONS_DIR / f"plan_{index}.json"


def _resolve_topk_plan(index: int) -> dict:
    from api.services.acg import topk_service
    topk = topk_service.get_last_topk()
    if topk is None:
        raise NotFoundError("Run Top-K first")
    plans = topk.get("plans") or []
    if index < 0 or index >= len(plans):
        raise NotFoundError(
            f"Plan index {index} out of range", details={"k_returned": len(plans)}
        )
    plan = dict(plans[index])
    # _build_prompt expects top-level goal/cost/step_count/steps/highlights.cve_ids.
    plan.setdefault("goal", topk.get("goal"))
    return plan


def generate_topk_explanation(index: int, force: bool = False) -> dict:
    plan = _resolve_topk_plan(index)
    cache_path = _topk_cache_path(index)

    if not force and cache_path.exists():
        try:
            payload = json.loads(cache_path.read_text(encoding="utf-8"))
            if payload.get("goal") == plan.get("goal") and payload.get("text"):
                return {
                    "text": payload["text"],
                    "model": payload.get("model"),
                    "cached": True,
                }
        except (json.JSONDecodeError, OSError):
            pass

    base_url, model, api_key = _resolve_credentials()

    try:
        from openai import OpenAI  # type: ignore
    except ImportError as exc:
        raise InputValidationError("openai package not installed") from exc

    client = OpenAI(base_url=base_url, api_key=api_key)
    prompt = _build_prompt(plan)
    text, reasoning = _stream_completion(client, model, prompt)
    if not text:
        raise InputValidationError("LLM returned an empty response")

    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(
        json.dumps(
            {
                "goal": plan.get("goal"),
                "index": index,
                "model": model,
                "text": text,
                "reasoning": reasoning,
            },
            indent=2,
        ),
        encoding="utf-8",
    )
    return {"text": text, "model": model, "cached": False}


def get_cached_topk_explanation(index: int) -> dict | None:
    try:
        plan = _resolve_topk_plan(index)
    except NotFoundError:
        return None
    cache_path = _topk_cache_path(index)
    if not cache_path.exists():
        return None
    try:
        payload = json.loads(cache_path.read_text(encoding="utf-8"))
    except (json.JSONDecodeError, OSError):
        return None
    if payload.get("goal") != plan.get("goal") or not payload.get("text"):
        return None
    return {"text": payload["text"], "model": payload.get("model"), "cached": True}
