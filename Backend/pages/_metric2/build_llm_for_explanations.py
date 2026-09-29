import os
import sys
from pathlib import Path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from handler.build_api import process_explanation_file
import utils

def extract_plan_cost(plan_file):
    """
    Extracts the cost value from a plan file.
    """
    try:
        with open(plan_file, 'r') as f:
            for line in f:
                if line.strip().startswith('; cost'):
                    # Example: "; cost = 3 (unit cost)"
                    parts = line.strip().split('=')
                    if len(parts) > 1:
                        cost_str = parts[1].split()[0]
                        return cost_str
    except Exception as e:
        print(f"Error reading plan cost from {plan_file}: {e}")
    return "N/A"

def _load_selected_option_atoms():
    """Read user_selected_option.txt and return list of atom strings inside the set."""
    project_root = utils.get_project_root()
    path = os.path.join(project_root, 'data', 'user_selected_option.txt')
    if not os.path.isfile(path):
        return []
    try:
        with open(path, 'r') as f:
            raw = f.read().strip()
    except Exception:
        return []
    if not raw:
        return []
    # File content looks like a python repr of a set, e.g.
    #   {'has-...-foo', 'has-...-bar'}
    try:
        import ast
        parsed = ast.literal_eval(raw)
        if isinstance(parsed, (set, frozenset, list, tuple)):
            return [str(a).strip() for a in parsed if str(a).strip()]
    except Exception:
        pass
    # Fallback: strip braces and split on commas
    inner = raw.strip().lstrip('{').rstrip('}')
    return [a.strip().strip("'").strip('"') for a in inner.split(',') if a.strip()]


def _load_cve_value_index():
    """Build {pddl-safe-value: cve-id} so the LLM can resolve atoms back to CVEs."""
    project_root = utils.get_project_root()
    cve_path = os.path.join(project_root, 'data', 'cve-data.json')
    if not os.path.isfile(cve_path):
        return {}
    try:
        import json
        with open(cve_path, 'r') as f:
            cve = json.load(f)
    except Exception:
        return {}

    from handler import curate  # same tokens the PDDL generator emitted

    index = {}
    for cid, entry in cve.items():
        for tok in curate.pddl_cve_values(entry):
            index[tok] = cid
    return index


def _resolve_atoms_to_cves(atoms):
    """For each atom, try to match its trailing value(s) against the CVE value index."""
    cve_index = _load_cve_value_index()
    resolved = []  # list of (atom, [matched_cve_ids])
    for atom in atoms:
        matched = []
        # Each token is a hyphenated PDDL-safe string. Try suffix matches.
        tokens = atom.split()
        for token in tokens:
            if token in cve_index:
                matched.append(cve_index[token])
        # Deduplicate preserving order
        seen = set()
        unique = []
        for c in matched:
            if c not in seen:
                seen.add(c)
                unique.append(c)
        resolved.append((atom, unique))
    return resolved


def generate_explanations(validation_file, prompt_file, temp_combined_file, output_file,
                          initial_plan_file=None, final_plan_file=None):
    """
    Convert a single option from a specific validation file into natural language using build_explanation.py and build_api,
    and save the result in a debug output file.
    """

    # Check if the validation file exists
    if not os.path.isfile(validation_file):
        print(f"Error: {validation_file} does not exist.")
        return

    # Check if the prompt file exists
    if not os.path.isfile(prompt_file):
        print(f"Error: {prompt_file} does not exist.")
        return

    # Read all explanations from the validation file
    with open(validation_file, 'r') as file:
        explanations = [line.strip() for line in file.readlines()]

    if not explanations:
        print("No explanations found in the validation file.")
        return

    # Combine all explanations into a single string
    combined_explanations = "\n".join(explanations)
    print(f"Processing combined explanations:\n{combined_explanations}")

    # Extract costs from plan files
    initial_cost = extract_plan_cost(initial_plan_file) if initial_plan_file else "N/A"
    final_cost = extract_plan_cost(final_plan_file) if final_plan_file else "N/A"

    # Read the prompt template
    try:
        with open(prompt_file, 'r') as file:
            prompt_template = file.read().strip()
        print(f"Loaded prompt template from {prompt_file}")
    except Exception as e:
        print(f"An error occurred while reading the prompt file: {e}")
        return

    # Build "selected option" context — the FULL set of atoms the user enforced,
    # mapped back to CVE IDs where possible.  Validation files only ever surface
    # the FIRST failed precondition, so without this context the LLM would only
    # mention one CVE even when the option enforces several.
    selected_atoms = _load_selected_option_atoms()
    option_lines = []
    if selected_atoms:
        resolved = _resolve_atoms_to_cves(selected_atoms)
        option_lines.append("Selected Option Atoms (ALL of these were flipped to enforce the configuration change):")
        for atom, cves in resolved:
            if cves:
                option_lines.append(f"  - {atom}  -> related CVE(s): {', '.join(cves)}")
            else:
                option_lines.append(f"  - {atom}")
        option_lines.append(
            "Note: the validation trace below reports only the FIRST failed precondition "
            "encountered by the planner, but ALL of the atoms listed above were modified as "
            "part of this option. The explanation MUST acknowledge every CVE listed above, "
            "not just the one named in the validation trace."
        )
    option_context = ("\n".join(option_lines) + "\n") if option_lines else ""

    # Add cost info + option context to the prompt
    cost_context = f"Initial Plan Cost: {initial_cost}\nFinal Plan Cost: {final_cost}\n"
    combined_prompt = cost_context + option_context + prompt_template

    # Combine explanations with the prompt
    try:
        with open(temp_combined_file, 'w') as temp_file:
            temp_file.write(combined_explanations + "\n")
            temp_file.write(combined_prompt)
        print(f"Combined input written to {temp_combined_file}")
    except Exception as e:
        print(f"An error occurred while writing to the temporary file: {e}")
        return

    # Generate the explanation. Do NOT swallow exceptions — propagate so the
    # caller's subprocess exits non-zero and the SSE stream surfaces the
    # actual upstream error (missing API key, 401, network drop) instead of
    # silently writing a stub "No explanation generated." line.
    explanation = process_explanation_file(temp_combined_file)
    if explanation is None:
        raise RuntimeError(
            "process_explanation_file returned None — LLM call produced no "
            "content."
        )
    print(f"Generated explanation: {explanation}")

    # Save the explanation to the output file
    try:
        with open(output_file, 'w') as output:
            output.write(f"Generated Explanation: {explanation}\n")
        print(f"Explanation saved to {output_file}")
    except Exception as e:
        print(f"An error occurred while saving the explanation: {e}")

def main():
    """
    Main function to execute the conversion process for all validation files.
    """
    project_root = utils.get_project_root()
    validation_folder = os.path.join(project_root, 'metric2_output', 'results', 'validations')
    prompt_file = os.path.join(project_root, 'inputs', 'explanation_Prompts.txt')
    temp_combined_file = os.path.join(project_root, 'inputs', 'explanation_input_to_llm.txt')
    output_folder = os.path.join(project_root, 'metric2_output', 'results', 'explanations')
    initial_plan_file = os.path.join(project_root, 'metric2_output', 'plans', 'initial_plan.txt')
    final_plan_file = os.path.join(project_root, 'metric2_output', 'plans', 'final_plan.txt')

    # Ensure the output directory exists
    os.makedirs(output_folder, exist_ok=True)

    # Iterate over all validation files in the folder
    for validation_file in Path(validation_folder).glob("*.txt"):
        validation_file = str(validation_file)  # Convert Path object to string
        print(f"Processing validation file: {validation_file}")

        # Generate a unique output file for each validation file
        output_file_name = f"all_explanations.txt"
        output_file = os.path.join(output_folder, output_file_name)

        # Call generate_explanations for the current validation file
        generate_explanations(validation_file, prompt_file, temp_combined_file, output_file,
                              initial_plan_file=initial_plan_file, final_plan_file=final_plan_file)

    print("All validation files have been processed.")

if __name__ == "__main__":
    main()