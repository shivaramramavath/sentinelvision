from __future__ import annotations

from typing import Sequence

from eval.configs import CONFIGURATIONS, Config
from eval.run_system import CandidateSample, evaluate_config_once


def build_ablation_configs() -> list[Config]:
    """Remove exactly one component at a time from D_full."""
    full = CONFIGURATIONS["D_full"]
    return [
        full.model_copy(update={"name": "D_full"}),
        full.model_copy(update={"name": "ablate_no_gate", "use_gate": False}),
        full.model_copy(update={"name": "ablate_no_norm", "use_norm": False}),
        full.model_copy(update={"name": "ablate_no_temporal", "use_temporal": False}),
        full.model_copy(update={"name": "ablate_no_plausibility", "use_plausibility": False}),
        full.model_copy(update={"name": "ablate_no_clock", "use_clock": False}),
        full.model_copy(update={"name": "ablate_no_hardneg", "use_hardneg": False}),
        full.model_copy(update={"name": "ablate_no_calibration", "use_calibration": False}),
        full.model_copy(update={"name": "ablate_logistic_model", "model": "logistic"}),
    ]


def run_ablations(
    cal_samples: Sequence[CandidateSample],
    test_samples: Sequence[CandidateSample],
) -> list[dict]:
    """Evaluate D_full and each single-component ablation on identical test data."""
    configs = build_ablation_configs()
    rows: list[dict] = []
    full_f1 = 0.0
    for idx, cfg in enumerate(configs):
        metrics = evaluate_config_once(cfg, cal_samples, test_samples)
        if idx == 0:
            full_f1 = metrics["f1"]
        rows.append(
            {
                "ablation": cfg.name,
                **metrics,
                "delta_f1_vs_full": metrics["f1"] - full_f1,
            }
        )
    return rows
