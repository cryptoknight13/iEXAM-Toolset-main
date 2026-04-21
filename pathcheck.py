import os
import re

def find_absolute_paths(root_dir):
    absolute_path_patterns = [
        re.compile(r'os\.path\.join\(.+__file__.+\)'),
        re.compile(r'os\.path\.abspath'),
        re.compile(r'logging\.basicConfig.+filename='),
        re.compile(r'["\']\/'),  # Unix-like absolute paths
        re.compile(r'["\']\w:\\')  # Windows absolute paths
    ]

    for subdir, _, files in os.walk(root_dir):
        for file in files:
            if file.endswith(('.py', '.json', '.txt', '.md')):
                filepath = os.path.join(subdir, file)
                with open(filepath, 'r', encoding='utf-8') as f:
                    content = f.read()
                    for pattern in absolute_path_patterns:
                        if pattern.search(content):
                            print(f"Potential absolute path in: {filepath}")
                            break

# Replace '/path/to/project' with your project directory
find_absolute_paths('/Users/rakeshpodder/Documents/GitHub/i-Exam-SACMAT/i-Exam-webApp')