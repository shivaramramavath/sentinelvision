"""Internal Prometheus /metrics endpoint for ML Service."""

from __future__ import annotations

import ipaddress

from fastapi import APIRouter, HTTPException, Request, Response

from src.core.metrics import render_metrics

router = APIRouter(tags=["metrics"])


def _is_internal_host(host: str | None) -> bool:
    if not host or host == "testclient":
        return True
    try:
        addr = ipaddress.ip_address(host)
        return addr.is_loopback or addr.is_private
    except ValueError:
        return False


@router.get("/metrics")
async def get_metrics(request: Request) -> Response:
    client_host = request.client.host if request.client else None
    if not _is_internal_host(client_host):
        raise HTTPException(status_code=403, detail="Metrics endpoint is internal only")
    payload, content_type = render_metrics()
    return Response(content=payload, media_type=content_type)
