from __future__ import annotations

import argparse
import csv
import json
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Sequence

import numpy as np
from eval.common.metrics import BaseEvaluator, set_deterministic_seed
from eval.configs import CONFIGURATIONS, Config
from eval.stats import clopper_pearson_ci


@dataclass(frozen=True)
class CandidateSample:
    identity_id: str
    is_match: int
    face_score: float
    reid_score: float
    norm_bonus: float = 0.0
    temporal_score: float = 0.5
    plausibility_score: float = 0.5
    clock_bonus: float = 0.0
    hardneg_penalty: float = 0.0
    gate_passed: bool = True
    day_gap: int = 0
    human_overridden: bool = False
    scenario: str = "daylight"


def score_sample(sample: CandidateSample, cfg: Config) -> float:
    """Compute a deterministic configuration score using only enabled pipeline stages."""
    if cfg.use_gate and not sample.gate_passed:
        return 0.0

    parts: list[float] = []
    if cfg.use_face:
        parts.append(sample.face_score)
    if cfg.use_reid:
        parts.append(sample.reid_score)
    base = float(np.mean(parts)) if parts else 0.0

    if cfg.use_norm:
        base += sample.norm_bonus
    if cfg.use_temporal:
        base = 0.7 * base + 0.3 * sample.temporal_score
    if cfg.use_plausibility:
        base = 0.8 * base + 0.2 * sample.plausibility_score
    if cfg.use_clock:
        base += sample.clock_bonus
    if cfg.use_hardneg:
        base -= sample.hardneg_penalty
    if cfg.model == "gbt" and cfg.use_face and cfg.use_reid:
        base += 0.05 * min(sample.face_score, sample.reid_score)

    if cfg.use_calibration:
        return float(np.clip(base, 0.0, 1.0))
    return float(1.0 / (1.0 + np.exp(-4.0 * (base - 0.5))))


def select_calibration_thresholds(
    cal_samples: Sequence[CandidateSample],
    cfg: Config,
    target_auto_precision: float = 0.99,
) -> tuple[float, float]:
    """Select review threshold and auto-accept threshold strictly on calibration split."""
    scores = np.array([score_sample(s, cfg) for s in cal_samples], dtype=np.float64)
    labels = np.array([s.is_match for s in cal_samples], dtype=np.int32)
    grid = np.linspace(0.05, 0.95, 91)

    best_f1 = -1.0
    review_thr = 0.5
    for thr in grid:
        pred = (scores >= thr).astype(np.int32)
        tp = int(np.sum((pred == 1) & (labels == 1)))
        fp = int(np.sum((pred == 1) & (labels == 0)))
        fn = int(np.sum((pred == 0) & (labels == 1)))
        f1 = (2 * tp) / max(1, 2 * tp + fp + fn)
        if f1 > best_f1:
            best_f1 = f1
            review_thr = float(thr)

    auto_thr = 0.99
    for thr in np.linspace(review_thr, 0.99, 50):
        pred = scores >= thr
        n_pos = int(np.sum(pred))
        if n_pos == 0:
            continue
        k_tp = int(np.sum(pred & (labels == 1)))
        if (k_tp / n_pos) >= target_auto_precision:
            auto_thr = float(thr)
            break

    return review_thr, auto_thr


def compute_ece(probs: np.ndarray, labels: np.ndarray, bins: int = 15) -> float:
    edges = np.linspace(0.0, 1.0, bins + 1)
    ece = 0.0
    n = len(probs)
    if n == 0:
        return 0.0
    for i in range(bins):
        upper = probs <= edges[i + 1] if i == bins - 1 else probs < edges[i + 1]
        mask = (probs >= edges[i]) & upper
        if np.any(mask):
            acc = float(np.mean(labels[mask]))
            conf = float(np.mean(probs[mask]))
            ece += (float(np.sum(mask)) / n) * abs(acc - conf)
    return float(ece)


def evaluate_config_once(
    cfg: Config,
    cal_samples: Sequence[CandidateSample],
    test_samples: Sequence[CandidateSample],
    scorer: Callable[[CandidateSample, Config], float] = score_sample,
) -> dict[str, float]:
    """Evaluate a single configuration on identical test data using calibration thresholds."""
    review_thr, auto_thr = select_calibration_thresholds(cal_samples, cfg)
    scores = np.array([scorer(s, cfg) for s in test_samples], dtype=np.float64)
    labels = np.array([s.is_match for s in test_samples], dtype=np.int32)

    pred = (scores >= review_thr).astype(np.int32)
    tp = int(np.sum((pred == 1) & (labels == 1)))
    fp = int(np.sum((pred == 1) & (labels == 0)))
    fn = int(np.sum((pred == 0) & (labels == 1)))

    precision = tp / max(1, tp + fp)
    recall = tp / max(1, tp + fn)
    f1 = (2 * precision * recall) / max(1e-12, precision + recall)

    neg_scores = np.sort(scores[labels == 0])
    pos_scores = scores[labels == 1]
    has_both = len(neg_scores) > 0 and len(pos_scores) > 0
    fmr_1 = float(np.mean(pos_scores >= np.quantile(neg_scores, 0.99))) if has_both else 0.0
    fmr_01 = float(np.mean(pos_scores >= np.quantile(neg_scores, 0.999))) if has_both else 0.0
    ece = compute_ece(scores, labels, bins=15)

    auto_mask = scores >= auto_thr
    n_auto = int(np.sum(auto_mask))
    k_auto_tp = int(np.sum(auto_mask & (labels == 1)))
    auto_prec = k_auto_tp / max(1, n_auto)
    if n_auto > 0:
        auto_ci_low, _ = clopper_pearson_ci(k_auto_tp, n_auto, alpha=0.05)
    else:
        auto_ci_low = 0.0
    coverage = n_auto / max(1, len(test_samples))
    human_workload = 1.0 - coverage
    overrides = sum(1 for i, s in enumerate(test_samples) if auto_mask[i] and s.human_overridden)
    override_rate = overrides / max(1, n_auto)

    return {
        "precision": float(precision),
        "recall": float(recall),
        "f1": float(f1),
        "fmr_at_1pct": fmr_1,
        "fmr_at_0_1pct": fmr_01,
        "ece": ece,
        "auto_precision": float(auto_prec),
        "auto_precision_ci_low": float(auto_ci_low),
        "coverage": float(coverage),
        "human_workload": float(human_workload),
        "override_rate": float(override_rate),
    }


class SystemEvaluator(BaseEvaluator):
    """Evaluates configurations A-D on identical calibration/test splits."""

    def __init__(
        self,
        cal_samples: Sequence[CandidateSample],
        test_samples: Sequence[CandidateSample],
        config_names: Sequence[str] = ("A_face", "B_reid", "C_fusion", "D_full"),
        seed: int = 42,
    ) -> None:
        self.cal_samples = cal_samples
        self.test_samples = test_samples
        self.config_names = config_names
        self.seed = seed

    def evaluate(self) -> list:
        set_deterministic_seed(self.seed)
        rows: list[dict] = []
        for name in self.config_names:
            cfg = CONFIGURATIONS[name]
            metrics = evaluate_config_once(cfg, self.cal_samples, self.test_samples)
            rows.append({"config": name, **metrics})
        return rows


def write_results_csv(rows: list[dict], out_path: str | Path) -> None:
    p = Path(out_path)
    p.parent.mkdir(parents=True, exist_ok=True)
    if not rows:
        return
    fieldnames = list(rows[0].keys())
    with p.open("w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Phase 59 system evaluation (A-D)")
    parser.add_argument(
        "--manifest", required=True, help="Path to frozen Phase 10 evaluation manifest"
    )
    parser.add_argument("--out", default="eval/results/system.csv", help="Output CSV path")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    manifest_path = Path(args.manifest)
    if not manifest_path.is_file():
        raise FileNotFoundError(
            f"BLOCKED: Frozen evaluation manifest not found at {manifest_path}."
        )
    data = json.loads(manifest_path.read_text(encoding="utf-8"))
    cal = [CandidateSample(**item) for item in data["calibration"]]
    test = [CandidateSample(**item) for item in data["test"]]
    rows = SystemEvaluator(cal, test, seed=args.seed).evaluate()
    write_results_csv(rows, args.out)
    print(json.dumps(rows, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
