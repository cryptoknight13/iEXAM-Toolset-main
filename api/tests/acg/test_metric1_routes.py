"""Metric 1 route tests."""
from __future__ import annotations

from unittest.mock import patch


def test_metric1_prepare_returns_409_when_prereqs_missing(client, isolated_data_dir):
    res = client.post("/api/acg/metric1/prepare")
    assert res.status_code == 409
    assert res.json()["error"]["code"] == "metric1_prereq_missing"


def test_metric1_prepare_happy(client, isolated_data_dir, monkeypatch, tmp_path):
    from api.core import config as cfg
    (isolated_data_dir / "goal.txt").write_text("Web Server A")
    plan_results = tmp_path / "_build_plan" / "results"
    plan_results.mkdir(parents=True)
    (plan_results / "optimal_plan.json").write_text("{}")
    monkeypatch.setattr(cfg, "PLAN_RESULTS_DIR", plan_results)

    import importlib
    from api.services.acg import metric1_service
    importlib.reload(metric1_service)

    with patch.object(metric1_service, "prepare") as p:
        res = client.post("/api/acg/metric1/prepare")
        assert res.status_code == 200
        assert res.json() == {"ready": True}
        p.assert_called_once()
