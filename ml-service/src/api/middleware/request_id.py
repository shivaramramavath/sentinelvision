"""Middleware to extract or generate x-request-id and bind it to ContextVar."""

import uuid
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from src.infrastructure.logging.logger import request_id_var


class RequestIdMiddleware(BaseHTTPMiddleware):
    async def dispatch(
        self,
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        incoming = request.headers.get("x-request-id")
        try:
            req_id = str(uuid.UUID(incoming)) if incoming else str(uuid.uuid4())
        except ValueError:
            req_id = str(uuid.uuid4())

        token = request_id_var.set(req_id)
        try:
            response = await call_next(request)
            response.headers["x-request-id"] = req_id
            return response
        finally:
            request_id_var.reset(token)
