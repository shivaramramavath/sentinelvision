"""Constant-time service-to-service token verification dependency."""

import hmac

from fastapi import Depends, Header

from src.config.settings import Settings, get_settings
from src.core.exceptions.errors import MLServiceError


def require_service_token(
    x_service_token: str | None = Header(default=None, alias="x-service-token"),
    settings: Settings = Depends(get_settings),
) -> None:
    expected = settings.ml_service_token.get_secret_value()
    if not x_service_token or not hmac.compare_digest(x_service_token, expected):
        raise MLServiceError("AUTH_INVALID_SERVICE_TOKEN", "Invalid service token", status_code=401)
