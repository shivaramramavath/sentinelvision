from __future__ import annotations

from typing import Sequence

from eval.configs import CONFIGURATIONS, Config
from eval.run_system import CandidateSample, evaluate_config_once

SCENARIOS: tuple[str, ...] = (
    "daylight",
    "low_light",
    "partial_occlusion",
    "oblique_or_overhead",
    "dense_crowd",
    "masks_and_headwear",
)


def evaluate_by_scenario(
    cal_samples: Sequence[CandidateSample],
    test_samples: Sequence[CandidateSample],
    cfg: Config | None = None,
) -> list[dict]:
    """Break down evaluation metrics across each recording scenario."""
    target_cfg = cfg or CONFIGURATIONS["D_full"]
    rows: list[dict] = []
    for scenario in SCENARIOS:
        subset = [s for s in test_samples if s.scenario == scenario]
        if not subset:
            continue
        metrics = evaluate_config_once(target_cfg, cal_samples, subset)
        rows.append({"scenario": scenario, "n": len(subset), **metrics})
    return rows
