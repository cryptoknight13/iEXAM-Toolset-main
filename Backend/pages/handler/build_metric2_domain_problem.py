import re
import os

CURR_DIR = os.path.dirname(os.path.abspath(__file__))
PDDL_DIR = os.path.abspath(os.path.join(CURR_DIR, "../../pddl"))
METRIC2_DIR = os.path.abspath(os.path.join(CURR_DIR, "../_metric2/metric2_domain"))

def modify_netdomain(input_filepath, output_filepath):
    """
    Modify the netdomain.pddl file to add (act_mode) and (init_change_mode) to the (:predicates) section,
    and ensure (act_mode) is correctly added inside the (:precondition) section of each action.
    """
    with open(input_filepath, 'r') as file:
        lines = file.readlines()

    modified_lines = []
    predicates_section = False

    for line in lines:
        # Handle (:predicates) section
        if "(:predicates" in line:
            predicates_section = True
        elif predicates_section and ")" in line:  # End of predicates section
            modified_lines.append("      (act_mode)\n      (init_change_mode)\n")
            predicates_section = False

        # Replace ":precondition (and " with ":precondition (and (act_mode)"
        if ":precondition (and" in line:
            line = line.replace(":precondition (and", ":precondition (and (act_mode) ")

        modified_lines.append(line)

    with open(output_filepath, 'w') as file:
        file.writelines(modified_lines)

def read_pddl(filepath):
    """Reads the PDDL file and returns its content."""
    with open(filepath, 'r') as file:
        return file.read()

def extract_actions(pddl_content):
    """Extracts actions from the PDDL content."""
    action_pattern = r'\(:action\s+([\w-]+).*?\)'
    actions = re.findall(action_pattern, pddl_content, re.DOTALL)
    return actions

def add_action(pddl_content, action_name, parameters, preconditions, effects):
    """Adds a new action to the PDDL content."""
    # Ensure effects are properly formatted, even if passed as a single string
    if isinstance(effects, str):
        effects = [effects]
    formatted_effects = "\n      ".join(effects)
    new_action = f"""
(:action {action_name}
    :parameters ({parameters})
    :precondition (and {preconditions})
    :effect (and
      {formatted_effects}
    )
)
"""
    # Insert the new action before the last closing parenthesis
    return pddl_content.strip()[:-1] + new_action + "\n)"

def modify_netproblem(input_file, output_file):
    """Modify the netproblem.pddl file as per the requirements."""
    with open(input_file, 'r') as file:
        content = file.read()

    # Add (init_change_mode) inside the (:init)
    content = re.sub(r'\(:init', r'(:init\n        (init_change_mode)', content)

    # Save the modified content to the new file
    with open(output_file, 'w') as file:
        file.write(content)

def read_goal_pddl(goal_pddl_path):
    """Reads the goal-pddl.txt file and returns a list of effect strings."""
    with open(goal_pddl_path, "r") as f:
        return [line.strip() for line in f if line.strip() and not line.strip().startswith(";")]

def main():
    input_file = os.path.join(PDDL_DIR, 'NetDomain.pddl')
    output_file = os.path.join(METRIC2_DIR, 'domain_template', 'NetDomain_for_m2.pddl')

    modify_netdomain(input_file, output_file)
    print(f"Modified file saved as: {output_file}")

    filepath = os.path.join(METRIC2_DIR, 'domain_template', 'NetDomain_for_m2.pddl')
    output_filepath = os.path.join(METRIC2_DIR, 'domain_template', 'NetDomain_for_m2.pddl')
    pddl_content = read_pddl(filepath)

     # Extract existing actions
    actions = extract_actions(pddl_content)
    print("Existing Actions:")
    for action in actions:
        print(f"- {action}")

    # Define new action details as a list
    parameters = "?node - node"
    preconditions = "(init_change_mode)"

    # Read effects from goal-pddl.txt
    goal_pddl_path = os.path.join(CURR_DIR, "../_metric2/data/goal-pddl.txt")
    effects = read_goal_pddl(goal_pddl_path)

    # Add a new action for each effect
    for effect in effects:
        target = re.search(r'\((?:exploited-[\w\d]+)\s+([\w-]+)\)', effect)
        if target:
            target_name = target.group(1)
            # Replace the specific target name with the ?node parameter in the effect
            updated_effect = re.sub(rf'\b{target_name}\b', '?node', effect)
            new_action_name = f"init_change_attacker-has-access-to-{target_name}"
            updated_pddl = add_action(pddl_content, new_action_name, parameters, preconditions, [updated_effect])
            pddl_content = updated_pddl  # Update the content for subsequent actions
        else:
            raise ValueError(f"Invalid effect format: {effect}. Could not extract target name.")

    # Add the flip action
    flip_action_name = "flip"
    flip_parameters = ""
    flip_preconditions = "(init_change_mode)"
    flip_effects = ["(act_mode)", "(not (init_change_mode))"]
    pddl_content = add_action(pddl_content, flip_action_name, flip_parameters, flip_preconditions, flip_effects)

    # Save the updated PDDL content to a different file
    with open(output_filepath, 'w') as file:
        file.write(pddl_content)
    print(f"Added new actions for all effects and the 'flip' action, and saved to '{output_filepath}'.")

    input_file = os.path.join(PDDL_DIR, 'newNetProblem.pddl')
    output_file = os.path.join(METRIC2_DIR, 'domain_template', 'NetProblem_for_m2.pddl')

    print("Modifying netproblem.pddl...")
    modify_netproblem(input_file, output_file)
    print(f"Modified file saved as {output_file}")

if __name__ == "__main__":
    main()
