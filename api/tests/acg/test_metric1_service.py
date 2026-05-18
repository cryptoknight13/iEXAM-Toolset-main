"""Metric 1 service tests."""
from __future__ import annotations


def test_config_has_metric1_and_handler_dirs():
    from api.core import config as cfg
    assert cfg.METRIC1_DIR.name == "_metric1"
    assert cfg.HANDLER_DIR.name == "handler"
    assert cfg.METRIC1_DIR.parent == cfg.HANDLER_DIR.parent
