"""ML service exceptions and standard API envelope handlers."""

from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse

from src.infrastructure.logging.logger import request_id_var


class MLServiceError(Exception):
    """Base application error for ML service."""

    def __init__(
        self,
        code: str,
        message: str,
        status_code: int = 400,
        details: dict[str, Any] | None = None,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.details = details


def envelope_error(
    code: str,
    message: str,
    status_code: int,
    details: dict[str, Any] | None = None,
) -> JSONResponse:
    error_body: dict[str, Any] = {"code": code, "message": message}
    if details is not None:
        error_body["details"] = details
    return JSONResponse(
        status_code=status_code,
        content={
            "data": None,
            "error": error_body,
            "meta": {"requestId": request_id_var.get("")},
        },
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(MLServiceError)
    async def handle_ml_error(_request: Request, exc: MLServiceError) -> JSONResponse:
        return envelope_error(exc.code, exc.message, exc.status_code, exc.details)

    @app.exception_handler(HTTPException)
    async def handle_http_error(_request: Request, exc: HTTPException) -> JSONResponse:
        detail = exc.detail
        if isinstance(detail, dict):
            code = str(detail.get("code", f"HTTP_{exc.status_code}"))
            message = str(detail.get("message", "Request failed"))
            details = detail.get("details")
            return envelope_error(code, message, exc.status_code, details)
        return envelope_error(f"HTTP_{exc.status_code}", str(detail), exc.status_code)

    @app.exception_handler(Exception)
    async def handle_unexpected_error(_request: Request, _exc: Exception) -> JSONResponse:
        return envelope_error("INTERNAL_ERROR", "Internal server error", 500)
