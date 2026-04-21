import json

NODE_DATA_PATH = "../data/node-data.json"
GOAL_TXT_PATH = "data/goal.txt"
GOAL_PDDL_PATH = "data/goal-pddl.txt"

def load_node_mapping(node_data_path):
    with open(node_data_path, "r") as f:
        node_data = json.load(f)
    mapping = {}
    for node_id, info in node_data.items():
        # Format name to lowercase and replace spaces with hyphens
        formatted_name = info["name"].lower().replace(" ", "-")
        mapping[info["name"]] = (node_id, formatted_name)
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
