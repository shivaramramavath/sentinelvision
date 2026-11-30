"""SSRF URL allowlist for ML service outbound asset fetches."""

from __future__ import annotations

import ipaddress
from typing import Protocol
from urllib.parse import urlparse


class IUrlAllowlist(Protocol):
    def is_allowed(self, url: str) -> bool: ...


class CloudinaryAllowlist:
    """Allows only HTTPS signed URLs from the configured Cloudinary cloud."""

    def __init__(self, cloud_name: str) -> None:
        self._cloud_name = cloud_name.strip()

    def is_allowed(self, url: str) -> bool:
        if not url or not self._cloud_name:
            return False
        parsed = urlparse(url)
        if parsed.scheme != "https":
            return False
        if parsed.username or parsed.password:
            return False
        host = (parsed.hostname or "").lower()
        if host != "res.cloudinary.com":
            return False
        try:
            ipaddress.ip_address(host)
            return False
        except ValueError:
            pass
        expected_prefix = f"/{self._cloud_name}/"
        return parsed.path.startswith(expected_prefix)
