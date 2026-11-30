from __future__ import annotations

from typing import Literal

from pydantic import BaseModel


class Config(BaseModel):
    """Configuration switches for system and ablation evaluation."""

    name: Literal["A_face", "B_reid", "C_fusion", "D_full"] | str
    use_face: bool = True
    use_reid: bool = True
    use_gate: bool
    use_norm: bool
    use_temporal: bool
    use_plausibility: bool
    use_clock: bool
    use_hardneg: bool
    use_calibration: bool = True
    model: Literal["logistic", "gbt"]


CONFIGURATIONS: dict[str, Config] = {
    "A_face": Config(
        name="A_face",
        use_face=True,
        use_reid=False,
        use_gate=True,
        use_norm=True,
        use_temporal=False,
        use_plausibility=False,
        use_clock=False,
        use_hardneg=False,
        use_calibration=True,
        model="logistic",
    ),
    "B_reid": Config(
        name="B_reid",
        use_face=False,
        use_reid=True,
        use_gate=True,
        use_norm=True,
        use_temporal=False,
        use_plausibility=False,
        use_clock=False,
        use_hardneg=False,
        use_calibration=True,
        model="logistic",
    ),
    "C_fusion": Config(
        name="C_fusion",
        use_face=True,
        use_reid=True,
        use_gate=True,
        use_norm=True,
        use_temporal=False,
        use_plausibility=False,
        use_clock=False,
        use_hardneg=False,
        use_calibration=True,
        model="gbt",
    ),
    "D_full": Config(
        name="D_full",
        use_face=True,
        use_reid=True,
        use_gate=True,
        use_norm=True,
        use_temporal=True,
        use_plausibility=True,
        use_clock=True,
        use_hardneg=True,
        use_calibration=True,
        model="gbt",
    ),
}
