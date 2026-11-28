"""Middleware to extract/generate trace headers, record HTTP metrics, and warn on slow requests."""

import logging
import time
import uuid
from collections.abc import Awaitable, Callable

from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware

from src.core.metrics import HTTP_REQUEST_DURATION
from src.core.tracing import parse_or_create_traceparent, trace_id_var, traceparent_var
from src.infrastructure.logging.logger import request_id_var

logger = logging.getLogger("sentinel_ml.http")
SLOW_REQUEST_MS = 300.0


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
        start = time.perf_counter()
        status_code = 500
        try:
            response = await call_next(request)
            status_code = response.status_code
            response.headers["x-request-id"] = req_id
            response.headers["traceparent"] = traceparent
            return response
        finally:
            duration_s = time.perf_counter() - start
            duration_ms = duration_s * 1000.0
            HTTP_REQUEST_DURATION.labels(
                route=request.url.path,
                method=request.method,
                status=str(status_code),
            ).observe(duration_s)
            if duration_ms > SLOW_REQUEST_MS:
                logger.warning(
                    "Slow ML request: %s %s took %.1f ms",
                    request.method,
                    request.url.path,
                    duration_ms,
                )
            request_id_var.reset(req_token)
            trace_id_var.reset(trace_token)
            traceparent_var.reset(tp_token)
