"""Run Fast Downward over the solvable metric2 problem to produce
metric2_output/plans/initial_plan.txt only.

Extracted from build_metric2_main.py so the API can show the user the initial
plan immediately after they save the initial state — without triggering the
full options-generation pipeline.

Side effects:
  - Writes metric2_output/plans/initial_plan.txt (and raw_initial_plan.txt).
  - Filters `(flip)` / `(flip )` lines from the plan.
  - Decrements the `; cost = N` line once to account for the removed flip.
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess

import utils
from build_helpers import create_plan


def _dec_cost(m: re.Match[str]) -> str:
    prefix, num, suffix = m.groups()
    new_val = max(0, int(num) - 1)
    return f"{prefix}{new_val}{suffix}"


def main() -> None:
    project_root = utils.get_project_root()
    plans_dir = os.path.join(project_root, "metric2_output", "plans")
    os.makedirs(plans_dir, exist_ok=True)

    original_domain_file = os.path.join(
        utils.get_domain_path(), "domain_template", "NetDomain_for_m2.pddl"
    )
    original_problem_file = os.path.join(
        utils.get_domain_path(), "solvable_domain", "solvable.pddl"
    )
    if not os.path.isfile(original_domain_file):
        raise FileNotFoundError(f"Missing domain file: {original_domain_file}")
    if not os.path.isfile(original_problem_file):
        raise FileNotFoundError(f"Missing problem file: {original_problem_file}")

    initial_plan = os.path.join(plans_dir, "initial_plan.txt")
    raw_initial_plan = os.path.join(plans_dir, "raw_initial_plan.txt")

    create_plan(original_domain_file, original_problem_file, initial_plan)

    if not os.path.isfile(initial_plan) or os.path.getsize(initial_plan) == 0:
        raise RuntimeError("Fast Downward produced no initial plan")

    shutil.copy(initial_plan, raw_initial_plan)

    with open(initial_plan, "r", encoding="utf-8") as f:
        lines = f.readlines()
    cleaned = [ln for ln in lines if ln.strip() not in ("(flip )", "(flip)")]
    text = "".join(cleaned)
    text = re.sub(
        r"(;\s*cost\s*=\s*)(\d+)([^0-9\n]*)",
        _dec_cost,
        text,
        count=1,
        flags=re.IGNORECASE,
    )
    with open(initial_plan, "w", encoding="utf-8") as f:
        f.write(text if text.endswith("\n") else text + "\n")

    print(f"Initial plan written: {initial_plan}")


if __name__ == "__main__":
    main()
