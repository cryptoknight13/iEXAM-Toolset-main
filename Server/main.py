from fastapi import FastAPI, File, UploadFile, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, PlainTextResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from pathlib import Path
import pathlib
import aiofiles
import subprocess
import json
import os
import sys
import asyncio
import time
from fastapi.responses import StreamingResponse

import logging

BASE_DIR = pathlib.Path(__file__).resolve().parent.parent   
# Configure logging
logging.basicConfig(
    filename=os.path.join(BASE_DIR, 'Logs/log.txt'),  # Log file name
    level=logging.INFO,            # Log level
    format='%(asctime)s - %(levelname)s - %(message)s',  # Log format
    filemode='a' 
)

try:
    from watchfiles import awatch
except ImportError:
    awatch = None  # pip install watchfiles

app = FastAPI()

BASE_DIR = pathlib.Path(__file__).resolve().parent.parent   

# script = BASE_DIR / "reset_metrics.sh"
# subprocess.run(["bash", script])

FRONTEND_BUILD_DIR = BASE_DIR / "Frontend" / "build"       

PAGES_DIR = BASE_DIR / "Backend" / "pages"
DATA_DIR = PAGES_DIR / "data"
GRAPH_DATA_DIR = PAGES_DIR / "data"

# === CORS (only if frontend served from different origin during development) ===
# adjust allowed origins as appropriate (localhost:3000, etc)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:8000"],  # change as needed
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

if FRONTEND_BUILD_DIR.exists():
    static_dir = FRONTEND_BUILD_DIR / "static"
    if static_dir.exists():
        app.mount("/static", StaticFiles(directory=static_dir), name="static")
    else:
        print("Warning: static folder not found at", static_dir)
else:
    print("Warning: Frontend build directory not found at", FRONTEND_BUILD_DIR)

def read_json_file(path):
    with path.open("r", encoding="utf-8") as f:
        return json.load(f)

@app.get("/", response_class=FileResponse)
async def serve_index():
    index_path = FRONTEND_BUILD_DIR / "index.html"
    if index_path.exists():
        return FileResponse(index_path)
    return JSONResponse({"error": "index.html not found, build your frontend first"}, status_code=404)

#get logs
@app.get("/api/log", response_class=PlainTextResponse)
def get_log():
    file_path = BASE_DIR / "Logs" / "log.txt"
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Log file not found")
    try:
        text = file_path.read_text(encoding="utf-8")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read file: {e}")
    return PlainTextResponse(content=text, status_code=200)

#upload initial files
@app.post("/api/upload")
async def upload_files(node_data_file: UploadFile = File(...), connectivity_data_file: UploadFile = File(...), cve_data_file: UploadFile = File(...), node_cve_data_file: UploadFile = File(...)):
    saved = []
    plan_graph_dir = PAGES_DIR / "_build_plan" / "graphData"
    plan_graph_dir.mkdir(parents=True, exist_ok=True)  # Ensure the directory exists

    for upload in (node_data_file, connectivity_data_file, cve_data_file, node_cve_data_file):
        original_name = pathlib.Path(upload.filename).name
        suffix = pathlib.Path(original_name).suffix.lower()

        if suffix != ".json":
            logging.info(f"Invalid file type for {original_name}. Only .json files are allowed.")
            raise HTTPException(
                status_code=400,
                detail=f"Invalid file type for {original_name}. Only .json files are allowed."
            )

        dest_path = DATA_DIR / original_name

        try:
            async with aiofiles.open(dest_path, 'wb') as out_file:
                while True:
                    chunk = await upload.read(1024 * 64)
                    if not chunk:
                        break
                    await out_file.write(chunk)

            # Copy the file to the plan_graph_dir
            plan_dest_path = plan_graph_dir / original_name
            plan_dest_path.write_bytes(dest_path.read_bytes())

            saved.append({
                "original": original_name,
                "saved_as": original_name,
                "path": str(dest_path)
            })

        except Exception as e:
            logging.info(f"Failed to save {original_name}: {e}")
            raise HTTPException(status_code=500, detail=f"Failed to save {original_name}: {e}")

    logging.info(f"Saved uploaded files at {DATA_DIR} and copied to {plan_graph_dir}")
    return {"success": True, "files": saved}

_START_I_EXAM_DIR = PAGES_DIR / "_start_i_EXAM"
#generate pddl files
@app.post("/api/generate-pddl")
def run_generate_pddl_script():
    try:
        generate_pddl_script_path = _START_I_EXAM_DIR / "generate_pddl_from_json.py"
        result = subprocess.run(
            ["python", generate_pddl_script_path], 
            capture_output=True, 
            text=True, 
            check=True
        )
        return {"success": True }
    except subprocess.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=e.stderr)

#download domain file    
PDDL_DIR = BASE_DIR / "Backend" / "pddl"
@app.get("/api/download/netdomain")
def download_netdomain():
    file_path = PDDL_DIR / "NetDomain.pddl"
    logging.info("Downloaded NetDomain.")
    return FileResponse(
        path=str(file_path),
        media_type="application/octet-stream",
        filename=file_path.name,       
    )

#download problem file
@app.get("/api/download/netproblem")
def download_netproblem():
    file_path = PDDL_DIR / "NetProblem.pddl"
    logging.info("Downloaded NetProblem.") 
    return FileResponse(
        path=str(file_path),
        media_type="application/octet-stream",
        filename=file_path.name,
    )
#get goals from node-data.json
@app.get("/api/goals")
def get_goals():
    file_path = DATA_DIR / "node-data.json"
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")

    data = read_json_file(file_path)
    goals = []
    for key, value in data.items():
        if isinstance(value, dict):
            node = value.get("name")
            if node == "Attacker":
                continue
            goals.append(str(node))
        else:
            continue
    return JSONResponse(content=goals)

_BUILD_PLAN_DIR = PAGES_DIR / "_build_plan"
_COPY_DATA = PAGES_DIR / "handler"

#save selected goal to goal.txt    
@app.post("/api/save-goal")
async def save_goal(request: Request):
    # script = BASE_DIR / "reset_metrics.sh"
    # subprocess.run(["bash", script])
    body = await request.json()
    goal = body.get("goal")
    file_path = DATA_DIR / "goal.txt" 
    file_path.write_text(str(goal), encoding="utf-8")
    modify_goal = _BUILD_PLAN_DIR / "modify_goal.py"
    subprocess.run(
            ["python", modify_goal], 
            capture_output=True, 
            text=True, 
            check=True
    )
    logging.info(f"Goal selected - {goal}")
    return {"status": "ok"}

_BUILD_PLAN_DIR = PAGES_DIR / "_build_plan"
_BUILD_PLAN_DATA = PAGES_DIR / "handler"
#generate optimal plan
@app.post("/api/build-optimal-plan")
def run_generate_pddl_script():
    try:
        build_optimal_plan = _BUILD_PLAN_DIR / "build_optimal_plan.py"
        subprocess.run(
            ["python", build_optimal_plan], 
            capture_output=True, 
            text=True, 
            check=True
        )
        build_explanation_for_plan = _BUILD_PLAN_DIR / "build_explanation_for_plan.py"
        subprocess.run(
            ["python", build_explanation_for_plan], 
            capture_output=True, 
            text=True, 
            check=True
        )
        build_plan_data = _BUILD_PLAN_DATA / "generate_plan_to_data.py"
        subprocess.run(
            ["python", build_plan_data], 
            capture_output=True, 
            text=True, 
            check=True
        )
        return {"success": True}
    except subprocess.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=e.stderr)
    
#get file contents of optimal_plan.txt
@app.get("/api/optimal-plan", response_class=PlainTextResponse)
def get_optimal_plan():
    file_path = _BUILD_PLAN_DIR / "results" / "optimal_plan.txt"
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Optimal plan file not found")
    try:
        text = file_path.read_text(encoding="utf-8")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read file: {e}")
    return PlainTextResponse(content=text, status_code=200)

#get explanation of optimal plan
@app.get("/api/plan-explanation", response_class=PlainTextResponse)
def get_plan_explanation():
    file_path = _BUILD_PLAN_DIR / "results" / "explanation_for_plan.txt"
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Explanation file not found")
    try:
        text = file_path.read_text(encoding="utf-8")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read file: {e}")
    return PlainTextResponse(content=text, status_code=200)



# --- Top-K: config endpoint ---
@app.post("/api/topk/config")
async def topk_config(request: Request):
  body = await request.json()
  k = int(body.get("k", 1))
  k = max(1, k)
  # Save the K where your builder can read it
  cfg_path = _BUILD_PLAN_DIR / "results" / "topk_k.txt"
  cfg_path.parent.mkdir(parents=True, exist_ok=True)
  cfg_path.write_text(str(k), encoding="utf-8")
  return {"success": True, "k": k}

# --- Top-K: runner (subprocess) ---
FORBID_PARENT = BASE_DIR / "Backend"    # <- parent directory that contains 'forbiditerative'

@app.post("/api/build-topk-plan")
def build_topk_plan():
    try:
        build_topk = _BUILD_PLAN_DIR / "build_topk_plan.py"

        # pass K if you support it (optional)
        cfg_k_file = _BUILD_PLAN_DIR / "results" / "topk_k.txt"
        k_val = cfg_k_file.read_text(encoding="utf-8").strip() if cfg_k_file.exists() else "2"

        env = dict(os.environ)
        env["TOPK_K"] = k_val

        # CRITICAL: set PYTHONPATH to parent of the package dir
        pp = env.get("PYTHONPATH", "")
        env["PYTHONPATH"] = str(FORBID_PARENT.resolve()) + (os.pathsep + pp if pp else "")

        res = subprocess.run(
            [sys.executable, str(build_topk.name)],   # run by filename in its own cwd
            cwd=str(_BUILD_PLAN_DIR),                 # keep all relative paths stable
            capture_output=True,
            text=True,
            check=False,
            env=env,
        )
        if res.returncode != 0:
            # surface real error to the UI
            detail = (res.stderr or res.stdout or "").strip()
            raise HTTPException(status_code=500, detail=detail)
        
        build_multi_plan_data = _BUILD_PLAN_DATA / "generate_multipleplan_to_data.py"
        subprocess.run(
            ["python", build_multi_plan_data], 
            capture_output=True, 
            text=True, 
            check=True
        )
        build_explantions = _BUILD_PLAN_DIR / "build_explanations_for_topk_plans.py"
        subprocess.run(
            ["python", build_explantions], 
            capture_output=True, 
            text=True, 
            check=True
        )


        return {"success": True}
    except subprocess.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=e.stderr or "topk failed")

# --- Top-K: fetch merged explanations ---
@app.get("/api/topk-plans")
def get_topk_explanations():
    """
    Return: { "plans": [ "explanation #1 text...", "explanation #2 text...", ... ] }
    Reads explanations from results/Top_k_plan_explanations.json
    """
    results_dir = _BUILD_PLAN_DIR / "results"
    explanations_path = results_dir / "Top_k_plan_explanations.json"

    explanations = []

    if explanations_path.exists():
        try:
            data = json.loads(explanations_path.read_text(encoding="utf-8"))
            # data is a list of dicts: { "plan_file": ..., "explanation": ... }
            for item in data:
                explanations.append(item.get("explanation", ""))
        except Exception:
            explanations = []

    return JSONResponse({"success": True, "plans": explanations})

# fetch topk plans (pddl)
@app.get("/api/topk-plans-pddl")
def get_topk_plan():
    file_path = _BUILD_PLAN_DIR / "results" / "topk_plans.json"
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Top K plan file not found")
    try:
        data = json.loads(file_path.read_text(encoding="utf-8"))
        plans = data.get("plans", [])

        output_plans = []

        output_text = ""
        for plan in plans:
            cost = plan["cost"]
            actions = plan["actions"]
            output_text += "\n".join(actions)
            output_text += f"\n; cost = {cost} (unit cost)"
            output_plans.append(output_text)

    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read file: {e}")
    return JSONResponse({"success": True, "plans": output_plans})

@app.get("/api/graph-data/{filename}")
async def get_graph_data(filename: str):
    files = {
        "node-data.json": GRAPH_DATA_DIR / "node-data.json",
        "cve-in-node.json": GRAPH_DATA_DIR / "cve-in-node.json",
        "cve-data.json": GRAPH_DATA_DIR / "cve-data.json",
        "connectivity-edge.json": GRAPH_DATA_DIR / "connectivity-edge.json",
    }
    file_path = files.get(filename)
    if not file_path or not file_path.exists():
        raise HTTPException(status_code=404, detail=f"{filename} not found")
    return JSONResponse(content=read_json_file(file_path))

@app.get("/api/plan-graph-data/{filename}")
async def get_plan_graph_data(filename: str):
    plan_graph_dir = PAGES_DIR / "_build_plan" / "graphData"
    files = {
        "node-data.json": plan_graph_dir / "node-data.json",
        "cve-in-node.json": plan_graph_dir / "cve-in-node.json",
        "cve-data.json": plan_graph_dir / "cve-data.json",
        "connectivity-edge.json": plan_graph_dir / "connectivity-edge.json",
    }
    file_path = files.get(filename)
    if not file_path or not file_path.exists():
        raise HTTPException(status_code=404, detail=f"{filename} not found in plan graphData")
    return JSONResponse(content=read_json_file(file_path))

@app.get("/api/metric2-graph-data/{filename}")
async def get_metric2_graph_data(filename: str):
    metric2_graph_dir = PAGES_DIR / "_metric2" / "graphData"
    files = {
        "node-data.json": metric2_graph_dir / "node-data.json",
        "cve-in-node.json": metric2_graph_dir / "cve-in-node.json",
        "cve-data.json": metric2_graph_dir / "cve-data.json",
        "connectivity-edge.json": metric2_graph_dir / "connectivity-edge.json",
    }
    file_path = files.get(filename)
    if not file_path or not file_path.exists():
        raise HTTPException(status_code=404, detail=f"{filename} not found in metric2 graphData")
    return JSONResponse(content=read_json_file(file_path))

@app.get("/api/metric2-plan-graph-data/{filename}")
async def get_metric2_plan_graph_data(filename: str):
    metric2_graph_dir = PAGES_DIR / "_metric2" / "graphData"
    files = {
        "node-data.json": metric2_graph_dir / "node-data.json",
        "cve-in-node.json": metric2_graph_dir / "cve-in-node.json",
        "cve-data.json": metric2_graph_dir / "cve-data.json",
        "connectivity-edge.json": metric2_graph_dir / "connectivity-edge.json",
    }
    file_path = files.get(filename)
    if not file_path or not file_path.exists():
        raise HTTPException(status_code=404, detail=f"{filename} not found in metric2 plan graphData")
    return JSONResponse(content=read_json_file(file_path))

@app.get("/api/goal-txt", response_class=PlainTextResponse)
def get_goal_txt():
    file_path = DATA_DIR / "goal.txt"
    if not file_path.exists():
        return PlainTextResponse(content="", status_code=200)
    return PlainTextResponse(content=file_path.read_text(encoding="utf-8").strip(), status_code=200)

_METRIC1_DIR = PAGES_DIR / "_metric1"

@app.get("/api/optimal-plan-json")
def get_optimal_plan_json():
    file_path = PAGES_DIR / "_build_plan" / "results" / "optimal_plan.json"
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Optimal plan JSON file not found")
    try:
        data = json.loads(file_path.read_text(encoding="utf-8"))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read file: {e}")
    return JSONResponse(content=data)

@app.post("/api/run-metric1-files")
def run_metric1_files():
    script_path = PAGES_DIR / "handler" / "build_metric1_files.py"
    try:
        subprocess.run(
            [sys.executable, str(script_path)],
            capture_output=True,
            text=True,
            check=True
        )
        return {"success": True}
    except subprocess.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=f"Failed to run build_metric1_files.py: {e.stderr}")

#save heuristic choice
@app.post("/api/save-heuristic-m1")
async def save_heuristic_choice(request: Request):
    file_path = _METRIC1_DIR / "data" / "heuristic_option.txt"
    file_path.parent.mkdir(parents=True, exist_ok=True)
    data = await request.json()
    choice = data.get("choice")
    if choice == "with":
        file_path.write_text("2")
    elif choice == "without":
        file_path.write_text("1")
    
    logging.info(f"Heuristic choice selected - {choice} heuristic")

    return {"saved": True}

_HANDLER_DIR = PAGES_DIR / "handler"
@app.post("/api/m1-analysis")
def run_m1_analysis():
    logging.info("Starting Metric 1 analysis...")
    m1_analysis_path = str(_METRIC1_DIR / "build_metric1_main.py")
    cmd = [sys.executable, m1_analysis_path]

    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        cwd=str(_METRIC1_DIR),  # run from the script directory
        check=False             # don't raise, we'll handle result
    )

    if proc.returncode != 0:
        raise HTTPException(
            status_code=500,
            detail={
                "message": "script failed",
                "returncode": proc.returncode,
                "stdout": proc.stdout,
                "stderr": proc.stderr,
                "cmd": cmd
            }
        )
    logging.info("Options generated.")
    pddl_normalize = _HANDLER_DIR / "pddl_option_m1.py"
    subprocess.run(
        ["python", pddl_normalize], 
        capture_output=True, 
        text=True, 
        check=True
    )
    return {"success": True, "stdout": proc.stdout}

#get options
@app.get("/api/options-m1")
async def get_options():
    norm_path = Path(_METRIC1_DIR / "data" / "pddl_options_normalized.txt")
    raw_path = Path(_METRIC1_DIR / "data" / "pddl_options.txt")
    norm_lines = [line.strip() for line in norm_path.read_text(encoding="utf-8").splitlines() if line.strip()] if norm_path.exists() else []
    raw_lines = [line.strip() for line in raw_path.read_text(encoding="utf-8").splitlines() if line.strip()] if raw_path.exists() else []
    return {"options": norm_lines, "raw_options": raw_lines}

#save selected option
@app.post("/api/save-option")
async def save_option(request: Request):
    file_path = _METRIC1_DIR / "data" / "user_selected_option.txt"
    data = await request.json()
    raw_option = data.get("raw_option")
    if not raw_option:
        return {"error": "missing raw_option"}
    Path(file_path).write_text(raw_option, encoding="utf-8")
    logging.info("Option selected and saved.")
    return {"saved": True}

#continue with m1 analysis
@app.post("/api/continue-m1-analysis")
def continue_m1_analysis():
    logging.info("Proceeding with analysis with the selected option...")
    try:
        solutions = _METRIC1_DIR / "build_solutions_domain.py"
        validate = _METRIC1_DIR / "build_validation_file.py"
        generate_results = _METRIC1_DIR / "build_llm_for_explanations.py"

        subprocess.run(
            ["python", solutions], 
            capture_output=True, 
            text=True, 
            check=True
        )
        subprocess.run(
            ["python", validate], 
            capture_output=True, 
            text=True, 
            check=True
        )
        subprocess.run(
            ["python", generate_results], 
            capture_output=True, 
            text=True, 
            check=True
        )

        # --- Run extract_cves.py after explanations are generated ---
        extract_cves_script = _METRIC1_DIR / "extract_cves.py"
        subprocess.run(
            [sys.executable, str(extract_cves_script)],
            capture_output=True,
            text=True,
            check=True
        )

        logging.info("Analysis completed.")
        return {"success": True}
    except subprocess.CalledProcessError as e:
        logging.info(f"Analysis failed with error {e.stderr}")
        raise HTTPException(status_code=500, detail=e.stderr)
    
#get m1 analysis results
@app.get("/api/m1-results", response_class=PlainTextResponse)
def get_plan_explanation():
    file_path = _METRIC1_DIR / "metric1_output" / "results" / "explanations" / "all_explanations.txt"
    if not file_path.exists():

        raise HTTPException(status_code=404, detail="M1 results file not found")
    try:
        text = file_path.read_text(encoding="utf-8")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read file: {e}")
    return PlainTextResponse(content=text, status_code=200)

@app.get("/api/cves")
def get_cves():
    cves_path = PAGES_DIR / "_metric1" / "data" / "cves.txt"
    if not cves_path.exists():
        return JSONResponse({"cves": []})
    try:
        lines = [line.strip() for line in cves_path.read_text(encoding="utf-8").splitlines() if line.strip()]
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read cves.txt: {e}")
    return JSONResponse({"cves": lines})

_METRIC2_DIR = PAGES_DIR / "_metric2"

@app.post("/api/save-goal-m2")
async def save_goal_m2(request: Request):
    """
    Accepts: { "goals": [ ... ] }
    Saves to _metric2/data/goal.txt (one goal per line)
    Also runs generate_goal_pddl.py after saving.
    """
    data = await request.json()
    goals = data.get("goals")
    if not isinstance(goals, list) or not all(isinstance(g, str) for g in goals):
        raise HTTPException(status_code=400, detail="Invalid goals format")
    file_path = PAGES_DIR / "_metric2" / "data" / "goal.txt"
    file_path.parent.mkdir(parents=True, exist_ok=True)
    file_path.write_text("\n".join(goals), encoding="utf-8")
    
    log_goals = ", ".join(goals)
    logging.info(f"Selected goals - {log_goals}")

    # Run generate_goal_pddl.py after saving the goals
    generate_goal_pddl_script = _METRIC2_DIR / "generate_goal_pddl.py"
    try:
        subprocess.run(
            [sys.executable, str(generate_goal_pddl_script)],
            cwd=str(PAGES_DIR / "_metric2"),
            capture_output=True,
            text=True,
            check=True
        )
    except subprocess.CalledProcessError as e:
        raise HTTPException(status_code=500, detail=f"Failed to run generate_goal_pddl.py: {e.stderr}")
    build_m2_domain = _HANDLER_DIR / "build_metric2_domain_problem.py"
    subprocess.run(
        ["python", build_m2_domain], 
        capture_output=True, 
        text=True, 
        check=True
    )
    build_m2_problem = _HANDLER_DIR / "build_metric2_files.py"
    subprocess.run(
        ["python", build_m2_problem], 
        capture_output=True, 
        text=True, 
        check=True
    )
    return {"saved": True, "goals": goals}

@app.post("/api/save-heuristic-m2")
async def save_heuristic_choice(request: Request):
    file_path = _METRIC2_DIR / "data" / "heuristic_option.txt"
    file_path.parent.mkdir(parents=True, exist_ok=True)
    data = await request.json()
    choice = data.get("choice")
    if choice == "with":
        file_path.write_text("2")
    elif choice == "without":
        file_path.write_text("1")

    logging.info(f"Heuristic choice selected - {choice} heuristic")
    return {"saved": True}

@app.post("/api/m2-analysis")
def run_m2_analysis():
    logging.info("Starting Metric 2 analysis...")
    m2_analysis_path = str(_METRIC2_DIR / "build_metric2_main.py")
    cmd = [sys.executable, m2_analysis_path]

    try:
        proc = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            cwd=str(_METRIC2_DIR),
            check=True
        )
        logging.info(f"Metric 2 analysis completed. Output: {proc.stdout}")
    except subprocess.CalledProcessError as e:
        logging.error(f"Metric 2 analysis failed. Error: {e.stderr}")
        raise HTTPException(
            status_code=500,
            detail={
                "message": "Metric 2 analysis script failed",
                "returncode": e.returncode,
                "stdout": e.stdout,
                "stderr": e.stderr,
                "cmd": cmd
            }
        )

    # Normalize PDDL options
    try:
        pddl_normalize_m2 = _HANDLER_DIR / "pddl_option_m2.py"
        subprocess.run(
            ["python", pddl_normalize_m2],
            capture_output=True,
            text=True,
            check=True
        )
        logging.info("PDDL options normalized successfully.")
    except subprocess.CalledProcessError as e:
        logging.error(f"PDDL normalization failed. Error: {e.stderr}")
        raise HTTPException(status_code=500, detail=f"PDDL normalization failed: {e.stderr}")

    # Generate initial plan
    try:
        initial_plan = _METRIC2_DIR / "generate_initial_plan_to_data.py"
        subprocess.run(
            ["python", initial_plan],
            capture_output=True,
            text=True,
            check=True
        )
        logging.info("Initial plan generated successfully.")
    except subprocess.CalledProcessError as e:
        logging.error(f"Initial plan generation failed. Error: {e.stderr}")
        raise HTTPException(status_code=500, detail=f"Initial plan generation failed: {e.stderr}")

    return {"success": True, "stdout": proc.stdout}

#get options
@app.get("/api/options-m2")
async def get_options():
    norm_path = Path(_METRIC2_DIR / "data" / "pddl_options_normalized.txt")
    raw_path = Path(_METRIC2_DIR / "data" / "pddl_options.txt")
    norm_lines = [line.strip() for line in norm_path.read_text(encoding="utf-8").splitlines() if line.strip()] if norm_path.exists() else []
    raw_lines = [line.strip() for line in raw_path.read_text(encoding="utf-8").splitlines() if line.strip()] if raw_path.exists() else []
    return {"options": norm_lines, "raw_options": raw_lines}

#save selected option
@app.post("/api/save-option-m2")
async def save_option(request: Request):
    file_path = _METRIC2_DIR / "data" / "user_selected_option.txt"
    data = await request.json()
    raw_option = data.get("raw_option")
    if not raw_option:
        return {"error": "missing raw_option"}
    Path(file_path).write_text(raw_option, encoding="utf-8")
    logging.info("Option selected and saved.")
    return {"saved": True}

#continue with m2 analysis
@app.post("/api/continue-m2-analysis")
def continue_m1_analysis():
    logging.info("Proceeding with analysis with the selected option...")
    try:
        solutions = _METRIC2_DIR / "build_solutions_domain.py"
        validate = _METRIC2_DIR / "build_validation_file.py"
        generate_results = _METRIC2_DIR / "build_llm_for_explanations.py"
        final_plan = _METRIC2_DIR / "generate_final_plan_to_data.py"

        subprocess.run(
            ["python", solutions], 
            capture_output=True, 
            text=True, 
            check=True
        )
        subprocess.run(
            ["python", validate], 
            capture_output=True, 
            text=True, 
            check=True
        )
        subprocess.run(
            ["python", generate_results], 
            capture_output=True, 
            text=True, 
            check=True
        )
        subprocess.run(
        ["python", final_plan], 
        capture_output=True, 
        text=True, 
        check=True
    )
        logging.info("Analysis completed.")
        return {"success": True}
    except subprocess.CalledProcessError as e:
        logging.info(f"Analysis failed with error {e.stderr}")
        raise HTTPException(status_code=500, detail=e.stderr)
    
#get m2 analysis results
@app.get("/api/m2-results", response_class=PlainTextResponse)
def get_plan_explanation():
    file_path = _METRIC2_DIR / "metric2_output" / "results" / "explanations" / "all_explanations.txt"
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="M2 results file not found")
    try:
        text = file_path.read_text(encoding="utf-8")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to read file: {e}")
    return PlainTextResponse(content=text, status_code=200)

#get m2 final plan
@app.get("/api/m2-final-plan", response_class=PlainTextResponse)
def get_m2_final_plan():
    final_plan_path = _METRIC2_DIR / "metric2_output" / "plans" / "final_plan.txt"
    initial_plan_path = _METRIC2_DIR / "metric2_output" / "plans" / "initial_plan.txt"

    if final_plan_path.exists():
        try:
            text = final_plan_path.read_text(encoding="utf-8")
            return PlainTextResponse(content=text, status_code=200)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to read final plan: {e}")

    # Fallback to initial_plan.txt if final_plan.txt is not found
    if initial_plan_path.exists():
        try:
            text = initial_plan_path.read_text(encoding="utf-8")
            return PlainTextResponse(content=text, status_code=200)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Failed to read initial plan: {e}")

    raise HTTPException(status_code=404, detail="No plan file found")



@app.on_event("startup")
async def _start_graph_watcher():
    if not awatch:
        print("watchfiles not installed, graph events will not work")
        return
    app.state.graph_queue = asyncio.Queue()
    app.state.graph_watch_task = asyncio.create_task(_watch_graph_dirs())

async def _watch_graph_dirs():
    print("Graph watcher started. Watching:", GRAPH_DATA_DIR, "and", str(PAGES_DIR / "_metric2" / "graphData"))
    targets = {"node-data.json", "cve-in-node.json", "cve-data.json", "connectivity-edge.json"}
    dirs_to_watch = [
        str(GRAPH_DATA_DIR),
        str(PAGES_DIR / "_metric2" / "graphData")
    ]
    async def watch_one_dir(watch_dir):
        async for changes in awatch(watch_dir, recursive=False):
            print("Detected changes in", watch_dir, ":", changes)
            for _, path in changes:
                name = pathlib.Path(path).name
                if name in targets:
                    print("Notifying frontend of change:", name)
                    await app.state.graph_queue.put({"ts": time.time(), "file": name, "dir": watch_dir})
                    break
    await asyncio.gather(*(watch_one_dir(d) for d in dirs_to_watch))

@app.on_event("shutdown")
async def _stop_graph_watcher():
    task = getattr(app.state, "graph_watch_task", None)
    if task:
        task.cancel()

@app.get("/api/graph-events")
async def graph_events():
    queue: asyncio.Queue = app.state.graph_queue

    async def event_stream():
        yield "event: ping\ndata: ok\n\n"
        while True:
            msg = await queue.get()
            yield f"event: graph-update\ndata: {json.dumps(msg)}\n\n"

    return StreamingResponse(event_stream(), media_type="text/event-stream")

#auto-open browser on startup - for ease during development
import webbrowser
import threading

# @app.on_event("startup")
# def open_browser():
#     # Run in a separate thread so it doesn't block server startup
#     def _open():
#         webbrowser.open("http://127.0.0.1:8000")
#     threading.Timer(1, _open).start()

@app.on_event("startup")
def open_browser():
    # Skip in containerized / headless environments
    if os.environ.get("DOCKER_ENV"):
        return
    def _open():
        webbrowser.open("http://127.0.0.1:8000")
    threading.Timer(1, _open).start()