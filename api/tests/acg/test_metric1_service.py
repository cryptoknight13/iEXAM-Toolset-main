"""Metric 1 service tests."""
from __future__ import annotations


def test_config_has_metric1_and_handler_dirs():
    from api.core import config as cfg
    assert cfg.METRIC1_DIR.name == "_metric1"
    assert cfg.HANDLER_DIR.name == "handler"
    assert cfg.METRIC1_DIR.parent == cfg.HANDLER_DIR.parent


def test_metric1_error_classes_present():
    from api.core import errors
    assert errors.Metric1PrereqError.status_code == 409
    assert errors.Metric1PrereqError.code == "metric1_prereq_missing"
    assert errors.Metric1ScriptError.status_code == 500
    assert errors.Metric1ScriptError.code == "metric1_script_failed"
    assert errors.Metric1NoOptionsError.status_code == 404
    assert errors.Metric1NoOptionsError.code == "metric1_no_options"
