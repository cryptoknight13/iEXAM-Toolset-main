import re
from pathlib import Path

def extract_cves(explanations_path, output_path):
    text = Path(explanations_path).read_text(encoding="utf-8")
    # Match both CVE-xxxx-xxxx and cve-xxxx-xxxx (case-insensitive)
    cves = set(re.findall(r"(?:CVE|cve)-\d{4}-\d{4,7}", text, re.IGNORECASE))
    cves = {cve.upper() for cve in cves}  # Normalize to uppercase
    print("Extracted CVEs:", cves)  # Debug print
    Path(output_path).write_text("\n".join(sorted(cves)), encoding="utf-8")

if __name__ == "__main__":
    # Use absolute paths for reliability
    base_dir = Path(__file__).parent
    explanations_file = base_dir / "metric1_output" / "results" / "explanations" / "all_explanations.txt"
    output_file = base_dir / "data" / "cves.txt"
    extract_cves(explanations_file, output_file)
