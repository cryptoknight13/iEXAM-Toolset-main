import os
import subprocess
import utils
import re
from pathlib import Path
from build_helpers import *

def _dec_cost(m):
        prefix, num, suffix = m.groups()
        new_val = max(0, int(num) - 1)  # clamp at 0 just in case
        return f"{prefix}{new_val}{suffix}"

def validate_plan(domain_path, problem_path, plan_path):
	print('Validating ...')
	val_path = os.path.join(utils.get_project_root(), '../../VAL/build/macos64/Release/bin/Validate')
	val_plan_cmd = [val_path, '-vv', domain_path, problem_path, plan_path]
	result = subprocess.run(val_plan_cmd, stdout=subprocess.PIPE, text=True)

	print(result.stdout.strip())
	return result.stdout.strip()


def main():
    # Fixed domain file path
    domain_file = os.path.join(utils.get_project_root(), 'metric2_output', 'solutions', 'original_domain_file.pddl')
    problem_file = os.path.join(utils.get_project_root(), 'metric2_output', 'solutions', 'original_problem_file.pddl')
    
    # Folder containing problem files
    solproblem_file = os.path.join(utils.get_project_root(), 'metric2_output', 'solutions', 'solProblem.pddl')

    #final plan creation
    final_plan = os.path.join(utils.get_project_root(), 'metric2_output', 'plans', 'final_plan.txt')
    create_plan(domain_file, solproblem_file, final_plan)
    with open(final_plan, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    cleaned = [ln for ln in lines if ln.strip() not in ('(flip )', '(flip)')]
    text = ''.join(cleaned)
    text = re.sub(r'(;\s*cost\s*=\s*)(\d+)([^0-9\n]*)', _dec_cost,text, count=1, flags=re.IGNORECASE)
    with open(final_plan, 'w', encoding='utf-8') as f:
        f.writelines(text) 
    
    # Folder to store generated plans
    raw_initial_plan = os.path.join(utils.get_project_root(), 'metric2_output', 'plans', 'raw_initial_plan.txt')
    
    # Folder to store validation results
    results_folder = os.path.join(utils.get_project_root(), 'metric2_output','results', 'validations')
    os.makedirs(results_folder, exist_ok=True)  # Ensure the results folder exists

    # Validate the plan and get the result as a string
    result = validate_plan(domain_file, solproblem_file, raw_initial_plan)
    
    # Save the validation result
    validation_file_name = f"validation_initial_plan_with_{Path(solproblem_file).stem}.txt"
    validation_file_path = os.path.join(results_folder, validation_file_name)
    os.makedirs(results_folder, exist_ok=True)  # Ensure the results folder exists
    with open(validation_file_path, 'w') as validation_file:
        validation_file.write(result)  # Write the result string directly
    
if __name__ == "__main__":
    main()
