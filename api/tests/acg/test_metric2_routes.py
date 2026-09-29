"""Metric 2 route tests."""
from __future__ import annotations

import json


def _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch):
    from api.core import config as cfg
    (isolated_data_dir / "goal.txt").write_text("Admin Server B")
    plan_results = tmp_path / "_build_plan" / "results"
    plan_results.mkdir(parents=True)
    (plan_results / "optimal_plan.json").write_text("{}")
    monkeypatch.setattr(cfg, "PLAN_RESULTS_DIR", plan_results)
    return cfg


def _reload_service():
    import importlib
    from api.services.acg import metric2_service
    importlib.reload(metric2_service)
    return metric2_service


def test_candidates_returns_409_when_prereqs_missing(client, isolated_data_dir):
    res = client.get("/api/acg/metric2/candidates")
    assert res.status_code == 409
    assert res.json()["error"]["code"] == "metric2_prereq_missing"


def test_candidates_excludes_attacker_and_goal(
    client, isolated_data_dir, monkeypatch, tmp_path,
):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    nodes = {
        "n0": {"name": "Attacker"},
        "n1": {"name": "Web Server A"},
        "n2": {"name": "Admin Server B"},
        "n3": {"name": "DNS Server A"},
    }
    (isolated_data_dir / "node-data.json").write_text(json.dumps(nodes))
    _reload_service()

    res = client.get("/api/acg/metric2/candidates")
    assert res.status_code == 200
    body = res.json()
    assert body["goal"] == "Admin Server B"
    assert "Attacker" not in body["nodes"]
    assert "Admin Server B" not in body["nodes"]
    assert set(body["nodes"]) == {"Web Server A", "DNS Server A"}


def test_initial_state_rejects_goal_in_selection(
    client, isolated_data_dir, monkeypatch, tmp_path,
):
    _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    _reload_service()
    res = client.post(
        "/api/acg/metric2/initial-state",
        json={"nodes": ["Admin Server B"]},
    )
    assert res.status_code == 422


def test_initial_state_writes_file_and_runs_steps(
    client, isolated_data_dir, monkeypatch, tmp_path,
):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    handler = tmp_path / "handler"
    handler.mkdir()
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    monkeypatch.setattr(cfg, "HANDLER_DIR", handler)
    svc = _reload_service()

    calls: list[str] = []

    def fake_run_step(step, script, cwd=None, extra_pythonpath=False):
        import subprocess
        calls.append(str(script))
        return subprocess.CompletedProcess(args=[str(script)], returncode=0, stdout="", stderr="")

    monkeypatch.setattr(svc, "_run_step", fake_run_step)
    res = client.post(
        "/api/acg/metric2/initial-state",
        json={"nodes": ["Web Server A", "DNS Server A"]},
    )
    assert res.status_code == 200
    assert (m2 / "data" / "goal.txt").read_text().splitlines() == [
        "Web Server A",
        "DNS Server A",
    ]
    assert len(calls) == 4
    assert any("generate_goal_pddl.py" in c for c in calls)
    assert any("build_metric2_domain_problem.py" in c for c in calls)
    assert any("build_metric2_files.py" in c for c in calls)
    assert any("generate_initial_plan_only.py" in c for c in calls)


def test_set_heuristic_validates_choice(
    client, isolated_data_dir, monkeypatch, tmp_path,
):
    _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    _reload_service()
    res = client.post("/api/acg/metric2/heuristic", json={"choice": "maybe"})
    assert res.status_code == 422


def test_set_heuristic_happy(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    svc = _reload_service()
    res = client.post("/api/acg/metric2/heuristic", json={"choice": "without"})
    assert res.status_code == 200
    assert svc.HEURISTIC_FILE.read_text() == "1"


def test_analyze_streams_done(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    handler = tmp_path / "handler"
    handler.mkdir()
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    monkeypatch.setattr(cfg, "HANDLER_DIR", handler)
    svc = _reload_service()

    def fake_run_step(step, script, cwd=None, extra_pythonpath=False):
        import subprocess
        return subprocess.CompletedProcess(args=[str(script)], returncode=0, stdout="", stderr="")
    monkeypatch.setattr(svc, "_run_step", fake_run_step)

    with client.stream("POST", "/api/acg/metric2/analyze") as res:
        assert res.status_code == 200
        body = b"".join(res.iter_bytes()).decode()
    assert "event: done" in body
    assert body.count('"status": "completed"') == 2


def test_options_404_when_no_options(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    _reload_service()
    res = client.get("/api/acg/metric2/options")
    assert res.status_code == 404
    assert res.json()["error"]["code"] == "metric2_no_options"


def test_options_returns_pairs(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    (m2 / "data" / "pddl_options.txt").write_text("{'a'}\n")
    (m2 / "data" / "pddl_options_normalized.txt").write_text("Option 1: a\n")
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    _reload_service()
    res = client.get("/api/acg/metric2/options")
    assert res.status_code == 200
    assert res.json()["options"] == [{"label": "Option 1: a", "raw": "{'a'}"}]


def test_set_option_rejects_unknown(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    (m2 / "data" / "pddl_options.txt").write_text("{'a'}\n")
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    _reload_service()
    res = client.post("/api/acg/metric2/option", json={"raw": "{'nope'}"})
    assert res.status_code == 422


def test_continue_streams_done(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    (m2 / "data" / "user_selected_option.txt").write_text("{'a'}")
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    svc = _reload_service()

    def fake_run_step(step, script, cwd=None, extra_pythonpath=False):
        import subprocess
        return subprocess.CompletedProcess(args=[str(script)], returncode=0, stdout="", stderr="")
    monkeypatch.setattr(svc, "_run_step", fake_run_step)

    with client.stream("POST", "/api/acg/metric2/continue") as res:
        assert res.status_code == 200
        body = b"".join(res.iter_bytes()).decode()
    assert "event: done" in body
    assert body.count('"status": "completed"') == 3


def test_continue_errors_when_no_option(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    _reload_service()
    with client.stream("POST", "/api/acg/metric2/continue") as res:
        assert res.status_code == 200
        body = b"".join(res.iter_bytes()).decode()
    assert "no_option_selected" in body


def test_results_parses_plans_and_costs(
    client, isolated_data_dir, monkeypatch, tmp_path,
):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    explanations = m2 / "metric2_output" / "results" / "explanations"
    explanations.mkdir(parents=True)
    (explanations / "all_explanations.txt").write_text("recovered fine")
    plans = m2 / "metric2_output" / "plans"
    plans.mkdir(parents=True)
    (plans / "initial_plan.txt").write_text(
        "0: (action-a x y)\n1: (action-b z w)\n; cost = 5\n"
    )
    (plans / "final_plan.txt").write_text(
        "0: (action-a x y)\n1: (action-c m n)\n2: (action-d p q)\n; cost = 8\n"
    )
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    _reload_service()

    res = client.get("/api/acg/metric2/results")
    assert res.status_code == 200
    body = res.json()
    assert body["explanation"] == "recovered fine"
    assert body["initial_cost"] == 5
    assert body["final_cost"] == 8
    assert len(body["initial_plan"]) == 2
    assert len(body["final_plan"]) == 3


def test_results_404_when_missing(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    _reload_service()
    res = client.get("/api/acg/metric2/results")
    assert res.status_code == 404


def test_graph_404_when_missing(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    (m2 / "data").mkdir(parents=True)
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    _reload_service()
    res = client.get("/api/acg/metric2/graph")
    assert res.status_code == 404


def test_graph_builds_payload(client, isolated_data_dir, monkeypatch, tmp_path):
    cfg = _seed_prereqs(isolated_data_dir, tmp_path, monkeypatch)
    m2 = tmp_path / "_metric2"
    graph_dir = m2 / "graphData"
    graph_dir.mkdir(parents=True)
    nodes = {
        "n0": {"name": "Attacker", "IP": "1.1.1.1", "location": "external",
               "internet": "yes", "label": "0"},
        "n1": {"name": "Web", "IP": "1.1.1.2", "location": "external",
               "internet": "yes", "label": "1"},
    }
    edges = {"ce0": ["n0", "n1"]}
    cve_in_node = {"n1": ["CVE-1"]}
    cves = {"CVE-1": {"cve-id": "CVE-1", "cvss_score": 9.8}}
    (graph_dir / "node-data.json").write_text(json.dumps(nodes))
    (graph_dir / "connectivity-edge.json").write_text(json.dumps(edges))
    (graph_dir / "cve-in-node.json").write_text(json.dumps(cve_in_node))
    (graph_dir / "cve-data.json").write_text(json.dumps(cves))
    monkeypatch.setattr(cfg, "METRIC2_DIR", m2)
    _reload_service()

    res = client.get("/api/acg/metric2/graph")
    assert res.status_code == 200
    body = res.json()
    assert len(body["nodes"]) == 2
    assert body["edges"] == [{"id": "ce0", "source": "n0", "target": "n1"}]
    assert body["attack_edges"] == [
        {"id": "ce0::CVE-1", "source": "n0", "target": "n1", "cve_id": "CVE-1"},
    ]
