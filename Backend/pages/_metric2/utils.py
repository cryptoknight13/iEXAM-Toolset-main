import os

def get_project_root():
	return os.path.dirname(os.path.abspath(__file__))

def get_domain_path():
	return os.path.join(get_project_root(), 'metric2_domain')

def get_working_dir(selected_analysis, selected_heuristic):
	return os.path.join(get_project_root(), selected_analysis, selected_heuristic, 'src')