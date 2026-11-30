from __future__ import annotations

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from eval.ablation import run_ablations  # noqa: E402
from eval.replay.replay_tool import RealTimeReplayTool, ReplayFrame  # noqa: E402
from eval.run_system import CandidateSample, SystemEvaluator, write_results_csv  # noqa: E402
from eval.scenarios import evaluate_by_scenario  # noqa: E402
from eval.stats import (  # noqa: E402
    bootstrap_ci,
    clopper_pearson_ci,
    mcnemar_holm_bonferroni,
    summarize_five_seeds,
)
from eval.tracking_metrics import (  # noqa: E402
    compute_live_operational_metrics,
    compute_tracking_metrics,
)


def _sample_dataset() -> tuple[list[CandidateSample], list[CandidateSample]]:
    cal = [
        CandidateSample("id1", 1, 0.92, 0.88, 0.05, 0.9, 0.9, 0.02, 0.0, True, 0, False),
        CandidateSample(
            "id2", 1, 0.85, 0.82, 0.04, 0.85, 0.85, 0.02, 0.0, True, 1, False, "low_light"
        ),
        CandidateSample("id3", 0, 0.30, 0.25, 0.0, 0.2, 0.3, 0.0, 0.15, True, 0, False),
        CandidateSample(
            "id4", 0, 0.20, 0.35, 0.0, 0.3, 0.2, 0.0, 0.20, True, 0, False, "dense_crowd"
        ),
    ]
    test = [
        CandidateSample("t1", 1, 0.94, 0.90, 0.05, 0.92, 0.91, 0.02, 0.0, True, 0, False),
        CandidateSample(
            "t2", 1, 0.82, 0.86, 0.03, 0.85, 0.88, 0.02, 0.0, True, 2, False, "low_light"
        ),
        CandidateSample(
            "t3", 0, 0.25, 0.28, 0.0, 0.2, 0.25, 0.0, 0.10, True, 0, False, "partial_occlusion"
        ),
        CandidateSample(
            "t4", 0, 0.18, 0.22, 0.0, 0.15, 0.20, 0.0, 0.15, False, 0, False, "masks_and_headwear"
        ),
    ]
    return cal, test


def test_configurations_ablations_and_csv(tmp_path: Path) -> None:
    cal, test = _sample_dataset()
    rows = SystemEvaluator(cal, test, seed=42).evaluate()
    assert [r["config"] for r in rows] == ["A_face", "B_reid", "C_fusion", "D_full"]
    for r in rows:
        assert 0.0 <= r["auto_precision_ci_low"] <= r["auto_precision"] <= 1.0
        assert 0.0 <= r["coverage"] <= 1.0

    csv_path = tmp_path / "system.csv"
    write_results_csv(rows, csv_path)
    assert csv_path.is_file()

    ablations = run_ablations(cal, test)
    assert len(ablations) == 9
    assert ablations[0]["ablation"] == "D_full"
    assert ablations[0]["delta_f1_vs_full"] == 0.0


def test_tracking_live_metrics_replay_and_scenarios() -> None:
    tm = compute_tracking_metrics(
        [(1, 1), (2, 1), (3, 2)], [(1, 1), (2, 1), (3, 2)], matched_pairs=3
    )
    assert tm["idf1"] == 1.0
    assert tm["mota"] == 1.0

    tool = RealTimeReplayTool(fps=100.0, pace_realtime=False)
    latencies = tool.replay(
        [ReplayFrame("cam1", 1000, {}), ReplayFrame("cam1", 1010, {})],
        lambda f: 120.0 if f.ts_ms == 1000 else 240.0,
    )
    live = compute_live_operational_metrics(
        latencies,
        false_alerts=1,
        camera_hours=2.0,
        total_review_seconds=120.0,
        true_candidates=4,
    )
    assert live["time_to_alert_p50_ms"] == 180.0
    assert live["false_alerts_per_camera_hour"] == 0.5
    assert live["reviewer_minutes_per_true_candidate"] == 0.5

    cal, test = _sample_dataset()
    scen_rows = evaluate_by_scenario(cal, test)
    assert len(scen_rows) == 4


def test_statistics_bootstrap_clopper_pearson_and_mcnemar() -> None:
    low, high = clopper_pearson_ci(99, 100, alpha=0.05)
    assert 0.94 < low < 0.99 < high < 1.0

    mean, sd, ci_lo, ci_hi = bootstrap_ci([0.8, 0.85, 0.9, 0.95], n_resamples=1000, seed=42)
    assert ci_lo <= mean <= ci_hi
    assert sd > 0

    s_mean, s_sd = summarize_five_seeds([0.90, 0.91, 0.89, 0.92, 0.90])
    assert round(s_mean, 4) == 0.904
    assert s_sd > 0

    baseline = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    cand_strong = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]
    cand_same = [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
    res = mcnemar_holm_bonferroni(baseline, {"strong": cand_strong, "same": cand_same})
    by_name = {r["name"]: r for r in res}
    assert by_name["strong"]["significant"] is True
    assert by_name["same"]["significant"] is False
