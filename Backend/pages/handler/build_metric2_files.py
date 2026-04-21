import re
import os

CURR_DIR = os.path.dirname(os.path.abspath(__file__))
PDDL_DIR = os.path.abspath(os.path.join(CURR_DIR, "../../pddl"))
METRIC2_DIR = os.path.abspath(os.path.join(CURR_DIR, "../_metric2/metric2_domain"))

def process_pddl(input_file, output_file):
    with open(input_file, 'r') as file:
        lines = file.readlines()

    # Remove initial conditions for system, struct, driver, cause, and function
    init_start = next(i for i, line in enumerate(lines) if "(:init" in line)
    init_end = next(i for i, line in enumerate(lines) if "(:goal" in line)
    init_lines = lines[init_start:init_end]
    filtered_init = [
        line for line in init_lines
        if not re.search(r'\(has-n\d+-(system|struct|driver|cause|function)', line)
    ]

    # Combine the updated content (do not touch the goal section)
    output_lines = (
        lines[:init_start] +
        filtered_init +
        lines[init_end:]
    )

    # Write to the output file
    with open(output_file, 'w') as file:
        file.writelines(output_lines)

def parse_domain(input_file, output_file):
    with open(input_file, 'r') as file:
        lines = file.readlines()

    # Extract the predicates section
    predicates_start = next(i for i, line in enumerate(lines) if "(:predicates" in line)
    predicates_end = next(i for i, line in enumerate(lines[predicates_start:], start=predicates_start) if line.strip() == ")")
    predicates = lines[predicates_start:predicates_end + 1]

    # Retain all predicates and add the %OPERATORS% placeholder
    output_lines = (
        lines[:predicates_end + 1] +
        ["\n%OPERATORS%\n\n )"]
    )

    # Write to the output file
    with open(output_file, 'w') as file:
        file.writelines(output_lines)

def parse_problem(input_file, output_file):
    with open(input_file, 'r') as file:
        lines = file.readlines()

    # Extract the init section
    init_start = next(i for i, line in enumerate(lines) if "(:init" in line)
    init_end = next(i for i, line in enumerate(lines) if "(:goal" in line)
    init_lines = lines[init_start:init_end]

    # Extract the goal section
    goal_start = next(i for i, line in enumerate(lines) if "(:goal" in line)
    goal_end = goal_start
    open_parens = 0
    for i in range(goal_start, len(lines)):
        open_parens += lines[i].count("(")
        open_parens -= lines[i].count(")")
        if open_parens == 0:
            goal_end = i
            break
    goal_lines = lines[goal_start:goal_end + 1]

    # Replace init and goal with placeholders
    output_lines = (
        lines[:init_start] +
        ["\n  (:init\n\n    %INIT%\n\n  )\n"] +
        ["  (:goal (and\n\n    %GOAL%\n\n  ))\n", ")\n"]
    )

    # Write to the output file
    with open(output_file, 'w') as file:
        file.writelines(output_lines)

def copy_problem(input_file, output_file):
    with open(input_file, 'r') as src, open(output_file, 'w') as dst:
        dst.writelines(src.readlines())

# Example usage
input_file = os.path.join(METRIC2_DIR, 'domain_template', 'NetProblem_for_m2.pddl')
output_file = os.path.join(METRIC2_DIR, 'unsolvable_domain', 'unsolvable.pddl')
process_pddl(input_file, output_file)

input_domain = os.path.join(METRIC2_DIR, 'domain_template', 'NetDomain_for_m2.pddl')
input_problem = os.path.join(METRIC2_DIR, 'domain_template', 'NetProblem_for_m2.pddl')
output_domain = os.path.join(METRIC2_DIR, 'domain_template', 'NetDomain_template_for_m2.pddl')
output_problem = os.path.join(METRIC2_DIR, 'domain_template', 'NetProblem_template_for_m2.pddl')

# Generate the parsed domain and problem files
parse_domain(input_domain, output_domain)
parse_problem(input_problem, output_problem)

output_problem_solv  = os.path.join(METRIC2_DIR, 'solvable_domain', 'solvable.pddl')
copy_problem(input_problem,output_problem_solv)