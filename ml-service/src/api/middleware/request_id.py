"""Middleware to extract or generate x-request-id and W3C traceparent."""

import uuid
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from src.core.tracing import parse_or_create_traceparent, trace_id_var, traceparent_var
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

        trace_id, traceparent = parse_or_create_traceparent(
            request.headers.get("traceparent")
        )

        req_token = request_id_var.set(req_id)
        trace_token = trace_id_var.set(trace_id)
        tp_token = traceparent_var.set(traceparent)
        try:
            response = await call_next(request)
            response.headers["x-request-id"] = req_id
            response.headers["traceparent"] = traceparent
            return response
        finally:
            request_id_var.reset(req_token)
            trace_id_var.reset(trace_token)
            traceparent_var.reset(tp_token)
