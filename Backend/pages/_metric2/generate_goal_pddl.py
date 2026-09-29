import json
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "handler"))
import curate  # noqa: E402

NODE_DATA_PATH = "../data/node-data.json"
GOAL_TXT_PATH = "data/goal.txt"
GOAL_PDDL_PATH = "data/goal-pddl.txt"

def load_node_mapping(node_data_path):
    with open(node_data_path, "r") as f:
        node_data = json.load(f)
    # Keyed by display label ("john (n3)" when hostnames repeat) and by raw
    # name; the PDDL object is the curated token so it matches NetProblem.pddl.
    labels = curate.node_labels(node_data)
    tokens = curate.node_tokens(node_data)
    mapping = {}
    for node_id, info in node_data.items():
        mapping[labels[node_id]] = (node_id, tokens[node_id])
        mapping.setdefault(info["name"], (node_id, tokens[node_id]))
    return mapping

def generate_goal_pddl(goal_txt_path, mapping):
    with open(goal_txt_path, "r") as f:
        goals = [line.strip() for line in f if line.strip()]
    output = []
    for goal in goals:
        if goal in mapping:
            node_id, formatted_name = mapping[goal]
            output.append(f"(exploited-{node_id} {formatted_name})")
        else:
            output.append(f"; Unknown goal: {goal}")
    return output

def main():
    mapping = load_node_mapping(NODE_DATA_PATH)
    goal_pddl = generate_goal_pddl(GOAL_TXT_PATH, mapping)
    with open(GOAL_PDDL_PATH, "w") as f:
        for line in goal_pddl:
            f.write(line + "\n")
    print(f"Generated {GOAL_PDDL_PATH}")

if __name__ == "__main__":
    main()
