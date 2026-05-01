"""Typed exceptions and a global FastAPI exception handler.

All error responses share the shape: {"error": {"code", "message", "details"}}
and use non-2xx HTTP statuses (closes Phase 0 BUG-API-004).
"""
from __future__ import annotations

from typing import Any

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


class ApiException(Exception):
    """Base class for application errors. Subclass to specialize."""

    status_code: int = 500
    code: str = "internal_error"

    def __init__(self, message: str, details: Any | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details


class ValidationError(ApiException):
    status_code = 422
    code = "validation_error"


class NotFoundError(ApiException):
    status_code = 404
    code = "not_found"


def install_exception_handlers(app: FastAPI) -> None:
    """Register the global handler so every error response uses one shape."""

    @app.exception_handler(ApiException)
    async def handle_api_exc(_: Request, exc: ApiException) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                }
            },
        )
