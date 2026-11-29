"""ThresholdStrategy mapping calibrated probability to alert bands."""

from __future__ import annotations

from typing import Literal, Protocol, runtime_checkable

from pydantic import BaseModel

Band = Literal["below", "low", "medium", "high"]


class Bands(BaseModel):
    low: float = 0.45
    medium: float = 0.65
    high: float = 0.85


class VerifyConfig(BaseModel):
    auto: float = 0.90
    faceOnlyStrict: float = 0.95
    margin: float = 0.12


class ThresholdProfileConfig(BaseModel):
    scope: str = "default"
    bands: Bands = Bands()
    reidOnlyBands: Bands = Bands(low=0.60, medium=0.78, high=0.92)
    verify: VerifyConfig = VerifyConfig()


@runtime_checkable
class IThresholdStrategy(Protocol):
    def band(self, p: float, modalities: set[str], camera_id: str) -> Band: ...


class ProfileThresholdStrategy:
    """Maps probability to below/low/medium/high using stricter bands for Re-ID-only."""

    def __init__(self, profile: ThresholdProfileConfig | None = None) -> None:
        self._profile = profile or ThresholdProfileConfig()

    def band(self, p: float, modalities: set[str], camera_id: str) -> Band:
        del camera_id
        b = self._profile.reidOnlyBands if modalities == {"reid"} else self._profile.bands
        if p >= b.high:
            return "high"
        if p >= b.medium:
            return "medium"
        if p >= b.low:
            return "low"
        return "below"
