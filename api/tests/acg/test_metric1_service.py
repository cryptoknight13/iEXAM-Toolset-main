"""Metric 1 service tests."""
from __future__ import annotations


def test_config_has_metric1_and_handler_dirs():
    from api.core import config as cfg
    assert cfg.METRIC1_DIR.name == "_metric1"
    assert cfg.HANDLER_DIR.name == "handler"
    assert cfg.METRIC1_DIR.parent == cfg.HANDLER_DIR.parent


def test_metric1_schemas_validate_request_bodies():
    import pytest
    from pydantic import ValidationError
    from api.schemas.acg.metric1 import (
        OptionsResponse,
        PrepareResponse,
        ResultsResponse,
        SavedResponse,
        SetHeuristicRequest,
        SetOptionRequest,
    )

    SetHeuristicRequest(choice="with")
    SetHeuristicRequest(choice="without")
    with pytest.raises(ValidationError):
        SetHeuristicRequest(choice="maybe")  # type: ignore[arg-type]

    SetOptionRequest(raw="{'foo bar'}")
    with pytest.raises(ValidationError):
        SetOptionRequest(raw="")

    PrepareResponse(ready=True)
    SavedResponse(saved=True)
    OptionsResponse(options=[{"label": "Option 1: …", "raw": "{'foo'}"}])
    ResultsResponse(explanation="hello", cves=["CVE-2024-0001"])


def test_metric1_error_classes_present():
    from api.core import errors
    assert errors.Metric1PrereqError.status_code == 409
    assert errors.Metric1PrereqError.code == "metric1_prereq_missing"
    assert errors.Metric1ScriptError.status_code == 500
    assert errors.Metric1ScriptError.code == "metric1_script_failed"
    assert errors.Metric1NoOptionsError.status_code == 404
    assert errors.Metric1NoOptionsError.code == "metric1_no_options"


def test_check_prereqs_passes_when_goal_and_plan_present(isolated_data_dir, monkeypatch, tmp_path):
    from api.core import config as cfg

    (isolated_data_dir / "goal.txt").write_text("Web Server A")

    plan_results = tmp_path / "_build_plan" / "results"
    plan_results.mkdir(parents=True)
    (plan_results / "optimal_plan.json").write_text("{}")
    monkeypatch.setattr(cfg, "PLAN_RESULTS_DIR", plan_results)

    import importlib
    from api.services.acg import metric1_service
    importlib.reload(metric1_service)

    metric1_service.check_prereqs()


def test_check_prereqs_raises_when_goal_missing(isolated_data_dir, monkeypatch, tmp_path):
    import pytest
    from api.core import config as cfg, errors

    plan_results = tmp_path / "_build_plan" / "results"
    plan_results.mkdir(parents=True)
    (plan_results / "optimal_plan.json").write_text("{}")
    monkeypatch.setattr(cfg, "PLAN_RESULTS_DIR", plan_results)

    import importlib
    from api.services.acg import metric1_service
    importlib.reload(metric1_service)

    with pytest.raises(errors.Metric1PrereqError):
        metric1_service.check_prereqs()


def test_check_prereqs_raises_when_plan_missing(isolated_data_dir, monkeypatch, tmp_path):
    import pytest
    from api.core import config as cfg, errors

    (isolated_data_dir / "goal.txt").write_text("Web Server A")
    monkeypatch.setattr(cfg, "PLAN_RESULTS_DIR", tmp_path / "missing")

    import importlib
    from api.services.acg import metric1_service
    importlib.reload(metric1_service)

    with pytest.raises(errors.Metric1PrereqError):
        metric1_service.check_prereqs()


def test_prepare_invokes_build_files_script(isolated_data_dir, monkeypatch, tmp_path):
    import subprocess
    from api.core import config as cfg

    (isolated_data_dir / "goal.txt").write_text("Web Server A")
    plan_results = tmp_path / "_build_plan" / "results"
    plan_results.mkdir(parents=True)
    (plan_results / "optimal_plan.json").write_text("{}")
    monkeypatch.setattr(cfg, "PLAN_RESULTS_DIR", plan_results)

    handler_dir = tmp_path / "handler"
    handler_dir.mkdir()
    (handler_dir / "build_metric1_files.py").write_text("# stub")
    monkeypatch.setattr(cfg, "HANDLER_DIR", handler_dir)

    import importlib
    from api.services.acg import metric1_service
    importlib.reload(metric1_service)

    captured = {}

    def fake_run(cmd, **kwargs):
        captured["cmd"] = cmd
        captured["kwargs"] = kwargs
        return subprocess.CompletedProcess(args=cmd, returncode=0, stdout="", stderr="")

    monkeypatch.setattr(metric1_service.subprocess, "run", fake_run)

    metric1_service.prepare()

    assert str(captured["cmd"][1]).endswith("build_metric1_files.py")
    assert captured["kwargs"]["check"] is False
    assert captured["kwargs"]["capture_output"] is True


def test_set_heuristic_writes_1_for_without(isolated_data_dir, monkeypatch, tmp_path):
    from api.core import config as cfg
    m1 = tmp_path / "_metric1"
    (m1 / "data").mkdir(parents=True)
    monkeypatch.setattr(cfg, "METRIC1_DIR", m1)

    import importlib
    from api.services.acg import metric1_service
    importlib.reload(metric1_service)

    metric1_service.set_heuristic("without")
    assert metric1_service.HEURISTIC_FILE.read_text() == "1"


def test_set_heuristic_writes_2_for_with(isolated_data_dir, monkeypatch, tmp_path):
    from api.core import config as cfg
    m1 = tmp_path / "_metric1"
    (m1 / "data").mkdir(parents=True)
    monkeypatch.setattr(cfg, "METRIC1_DIR", m1)

    import importlib
    from api.services.acg import metric1_service
    importlib.reload(metric1_service)

    metric1_service.set_heuristic("with")
    assert metric1_service.HEURISTIC_FILE.read_text() == "2"


def test_set_heuristic_rejects_unknown_choice(isolated_data_dir):
    import pytest
    from api.core import errors
    from api.services.acg import metric1_service
    with pytest.raises(errors.InputValidationError):
        metric1_service.set_heuristic("maybe")  # type: ignore[arg-type]
