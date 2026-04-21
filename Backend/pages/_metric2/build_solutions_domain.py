import os
import utils

def implement_solution(input_file, output_file, keywords, goal_ignored=None):
    """
    Simple match-and-remove:
    - Convert each 'has-initial-state-<pred> <args>' to '(<pred> <args>)'
    - Remove those exact lines from the (:init ...) block
    - Do NOT touch the goal section or anything else
    """
    # 1) Build the exact PDDL atoms to remove
    to_remove = []
    for kw in keywords:
        s = kw.strip()
        if s.startswith('has-initial-state-'):
            s = s[len('has-initial-state-'):].strip()
        parts = s.split(maxsplit=1)
        if len(parts) == 2:
            pred, args = parts[0].strip(), parts[1].strip()
            to_remove.append(f"({pred} {args})")
        elif len(parts) == 1:
            to_remove.append(f"({parts[0]})")

    # 2) Read file and locate (:init ...) block (simple balanced scan)
    with open(input_file, 'r', encoding='utf-8') as f:
        text = f.read()

    init_pos = text.find('(:init')
    if init_pos == -1:
        # No init → just copy
        with open(output_file, 'w', encoding='utf-8') as f:
            f.write(text)
        return

    # find the '(' that starts the init block and its balanced ')'
    block_start = text.rfind('(', 0, init_pos + 1)
    if block_start == -1:
        block_start = init_pos
    depth = 0
    end = None
    for i in range(block_start, len(text)):
        if text[i] == '(':
            depth += 1
        elif text[i] == ')':
            depth -= 1
            if depth == 0:
                end = i
                break
    if end is None:
        # Unbalanced; safest is to leave file unchanged
        with open(output_file, 'w', encoding='utf-8') as f:
            f.write(text)
        return

    # 3) Filter lines inside the init block
    init_block = text[block_start:end+1]
    before = text[:block_start]
    after = text[end+1:]

    # Keep '(:init' and closing ')', only filter predicate lines
    lines = init_block.splitlines()
    kept_lines = []
    for ln in lines:
        ln_stripped = ln.strip()
        # if this line contains any exact PDDL atom we want to remove, skip it
        if any(rem in ln_stripped for rem in to_remove) and ln_stripped.startswith('(') and not ln_stripped.startswith('(:init'):
            continue
        kept_lines.append(ln)

    new_init_block = '\n'.join(kept_lines)
    with open(output_file, 'w', encoding='utf-8') as f:
        f.write(before + new_init_block + after)

def read_options(path):
    with open(path, 'r', encoding='utf-8') as f:
        s = f.read().strip()
    if s.startswith('{') and s.endswith('}'):
        s = s[1:-1]
    return [p.strip().strip("'").strip('"') for p in s.split(',') if p.strip()]

def main():
# Example call:
    problem_in = os.path.join(utils.get_project_root(), 'metric2_output','solutions', 'original_problem_file.pddl')
    options_in  = os.path.join(utils.get_project_root(), 'data', 'user_selected_option.txt')
    problem_out = os.path.join(utils.get_project_root(), 'metric2_output','solutions', 'solProblem.pddl')
    
    #generate_one_removed_variants(problem_in, problem_out, problem_out)

    opts = read_options(options_in)
    implement_solution(problem_in, problem_out, opts, goal_ignored=None)

if __name__ == "__main__":
    main()