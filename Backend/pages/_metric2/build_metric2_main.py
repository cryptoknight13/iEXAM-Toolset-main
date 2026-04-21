import os
import sys
import csv
import ast
import subprocess
import shutil
import re
import json
import utils
from datetime import datetime
sys.path.append(os.path.join(utils.get_project_root(), '../handler'))
from build_api import process_explanation_file
from build_explanation import extract_plan
from Metric2.no_heuristic.src import Metric2_Network_No_Heuristic
from Metric2.with_heuristic.src import Metric2_Network_With_Heuristic
from build_helpers import *
# from build_llm_for_options import convert_options_to_natural_language
# from build_solutions_domain import *	

def parse(result):
	raw_file = os.path.join(utils.get_project_root(), 'parsed', get_unique_filename("raw"))
	with open(raw_file, 'w') as file:
		# Write the explanation string to the file
		raw_output = result
		file.write(raw_output + '\n')

	print('Parsing output ...')
	explanation_file = os.path.join(utils.get_project_root(), 'parsed', get_unique_filename("explanation"))
	# parse_output(raw_file, explanation_file)
	# plan_repair_info = extract_plan_repair_info(raw_file, explanation_file)
	# explanation = process_explanation_file(explanation_file)

	# return plan_repair_info, explanation

def get_unique_filename(base_filename):
	timestamp = datetime.now().strftime("%Y-%m-%d_%H:%M:%S")
	return f"{base_filename}_{timestamp}.txt"

def extract_cost(filename):
	cost = None
	flip = False
	flip_count = 0
	with open(filename, 'r') as file:
		for line in file:
			if "(flip )" in line:
				flip = True
				flip_count += 1
			if not flip:
				flip_count += 1
			if "; cost =" in line:
				cost_part = line.split('; cost =')[1].strip()
				cost = float(cost_part.split()[0])
	return cost if not flip else cost - flip_count


def pick_plan(plan_path_1, plan_path_2):
	cost_1 = extract_cost(plan_path_1)
	cost_2 = extract_cost(plan_path_2)
	print("Menu:")
	print(f"1. Cost from file 1: {cost_1}")
	print(f"2. Cost from file 2: {cost_2}")
	
	while True:
		choice = input("Choose a cost (1 or 2): ")
		if choice == '1':
			print(f'Cost changes from {cost_2} to {cost_1}')
			return plan_path_1, cost_1
		elif choice == '2':
			print(f'Cost changes from {cost_1} to {cost_2}')
			return plan_path_2, cost_2
		else:
			print("Invalid choice, please enter 1 or 2.")	


def generate_json_m1(results_path, plan_path, json_file_path, goal, chosen_solution, plan_repair_info, explanation):
	with open(results_path, 'r') as file:
		reader = csv.DictReader(file)
		results_data = list(reader)
	
		if results_data and 'All Solutions' in results_data[0]:
			try:
				solutions = ast.literal_eval(results_data[0]['All Solutions'])

				readable_changes = all_solution_changes_toString(solutions)

				results_data[0]['All Solutions'] = readable_changes
			except Exception as e:
				print(f"Error parsing 'All Solutions': {e}")

	with open(plan_path, 'r') as file:
		lines = file.readlines()
		plan = []
		for line in lines:
			if "; cost =" in line:
				continue
			else:
				plan.append(line.strip())

	chosen_solution = chosen_solution_toString(chosen_solution)
	metric = 'Metric1'

	with open(json_file_path, 'w') as json_file:
		json_data = {
			'goal': goal,
			'metric': metric,
			'results': results_data,
			'plan': plan,
			'chosen_solution': list(chosen_solution),
			'plan_repair_info': plan_repair_info,
			'explanation': explanation

		}
		json.dump(json_data, json_file, indent=4)

def all_solution_changes_toString(solutions):
	all_changes = []
	for i, solution in enumerate(solutions, start=1):
		changes = []
		for entry in solution:
			entry = entry.replace('dot', '.')
			changes.append('a change in ' + entry.split(' ')[-1])
			changes[-1] = changes[-1].replace('-', ' ')
		changes_str = ' and '.join(changes)
		all_changes.append(changes_str)
	return all_changes

def chosen_solution_toString(chosen_solution):
	changes = []
	for entry in chosen_solution:
		entry = entry.replace('dot', '.')
		changed_str = 'a change in ' + entry.split(' ')[-1]
		changed_str = changed_str.replace('-', ' ')
		changes.append(changed_str)
	return changes

# base_dir =  os.path.dirname(os.path.abspath(__file__))
# goal_file = os.path.join(base_dir, "data", "goal.txt")  # Updated path to use a local 'data' directory

# # Ensure the file exists or prompt the user for input
# if not os.path.isfile(goal_file):
#     print("Goal file not found. Please enter the goal manually:")
#     goal = input("Enter the goal (1-6): ").strip()

#     # Save the goal to the file for future use
#     os.makedirs(os.path.dirname(goal_file), exist_ok=True)
#     with open(goal_file, 'w') as f:
#         f.write(goal)
#     print(f"Goal saved to {goal_file}")
# else:
#     # Read the goal from the file
#     with open(goal_file) as f:
#         goal = f.read().strip()

# print(f"Goal: {goal}")


import subprocess
base_dir =  os.path.dirname(os.path.abspath(__file__))
clean_up_path = os.path.join(base_dir, 'clean-result.py')
subprocess.run(['python3', clean_up_path], capture_output=True, text=True)

# def goal_selection_mapping_M2():
#     """
#     Prompt the user to select a goal node and return the corresponding PDDL file.
#     """
#     goals = {
#         1: 'web_for_m2.pddl',
#         2: 'admin_for_m2.pddl',
#         3: 'dns_for_m2.pddl',
#         4: 'ftp_for_m2.pddl',
#         5: 'mail_for_m2.pddl',
#         6: 'sql_for_m2.pddl'
#     }
#
#     # Display the goal options to the user
#     print("Select a goal node:")
#     for key, value in goals.items():
#         print(f"{key}: {value}")
#
#     # Prompt the user for input
#     while True:
#         try:
#             goal = int(input("Enter the number corresponding to your goal node (1-6): ").strip())
#             if goal in goals:
#                 return goals[goal]
#             else:
#                 print("Invalid choice. Please select a number between 1 and 6.")
#         except ValueError:
#             print("Invalid input. Please enter a number between 1 and 6.")

def _dec_cost(m):
        prefix, num, suffix = m.groups()
        new_val = max(0, int(num) - 1)  # clamp at 0 just in case
        return f"{prefix}{new_val}{suffix}"

# def get_inputs():
#     """
#     Get metric and heuristic choices from command-line input.
#     """
#     print("Select Metric Analysis:")
#     print("1. Metric1")
#     print("2. Metric2")
#     metric_choice = int(input("Enter your choice (1 or 2): ").strip())
#
#     print("\nSelect Heuristic Option:")
#     print("1. No Heuristic")
#     print("2. With Heuristic")
#     heuristic_choice = int(input("Enter your choice (1 or 2): ").strip())
#
#     return metric_choice, heuristic_choice
#
# def analysis_prompt(choice):
#     """
#     Map metric choice to the corresponding analysis type.
#     """
#     if choice == 1:
#         selected_analysis = 'Metric1'
#     elif choice == 2:
#         selected_analysis = 'Metric2'
#     else:
#         raise ValueError("Invalid metric choice. Please select 1 or 2.")
#     return selected_analysis

def heuristic_prompt(choice):
    """
    Map heuristic choice to the corresponding heuristic type.
    """
    if choice == 1:
        selected_heuristic = 'no_heuristic'
    elif choice == 2:
        selected_heuristic = 'with_heuristic'
    else:
        raise ValueError("Invalid heuristic choice. Please select 1 or 2.")
    return selected_heuristic


def main():

	setup_output_dirs()
	
	heuristic_file_path = os.path.join(utils.get_project_root(), "data", "heuristic_option.txt")
	with open(heuristic_file_path, 'r') as f:
		heuristic_input = int(f.readline().strip())

	selected_analysis = 'Metric2'

	selected_heuristic = heuristic_prompt(heuristic_input)

	file_names = []
	result_file_base_name = ''

	chosen_func = None
	if selected_analysis == 'Metric2':
		selected_goal = 'admin_for_m2.pddl'
		file_names = [selected_goal]
		
		original_domain_file = os.path.join(utils.get_domain_path(), 'domain_template', 'NetDomain_for_m2.pddl')
		original_problem_file = os.path.join(utils.get_domain_path(), 'solvable_domain', 'solvable.pddl')
		initial_plan = os.path.join(utils.get_project_root(), 'metric2_output', 'plans', f'initial_plan.txt')
		raw_initial_plan = os.path.join(utils.get_project_root(), 'metric2_output', 'plans', f'raw_initial_plan.txt')
		create_plan(original_domain_file, original_problem_file, initial_plan)
		shutil.copy(initial_plan, raw_initial_plan)
		with open(initial_plan, 'r', encoding='utf-8') as f:
			lines = f.readlines()
		cleaned = [ln for ln in lines if ln.strip() not in ('(flip )', '(flip)')]
		text = ''.join(cleaned)
		text = re.sub(r'(;\s*cost\s*=\s*)(\d+)([^0-9\n]*)', _dec_cost,text, count=1, flags=re.IGNORECASE)
		with open(initial_plan, 'w', encoding='utf-8') as f:
			f.write(text if text.endswith('\n') else text + '\n')
			
		solution_domain_file = os.path.join(utils.get_project_root(), 'metric2_output','solutions', 'original_domain_file.pddl')
		shutil.copy(original_domain_file, solution_domain_file)
		solution_problem_file = os.path.join(utils.get_project_root(), 'metric2_output','solutions', 'original_problem_file.pddl')
		shutil.copy(original_problem_file, solution_problem_file)
		
		

		if selected_heuristic == 'no_heuristic':
			result_file_base_name = 'results_m2_network_no_heuristic'
			chosen_func = Metric2_Network_No_Heuristic.run
		elif selected_heuristic == 'with_heuristic':
			result_file_base_name = 'results_m2_network_with_heuristic'
			chosen_func = Metric2_Network_With_Heuristic.run
		else:
			print('Error: invalid selection')
			sys.exit()

	
	chosen_func()
	result_file_path = os.path.join(utils.get_project_root(), 'metric2_output', 'results', f'{result_file_base_name}.csv')

	process_and_save_options_from_file(result_file_path)
		#fetch the solutions from pddl_options.txt and give user to select one

		#fetch_and_save_user_selected_solution()
if __name__=='__main__':
	main()

