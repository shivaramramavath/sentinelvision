import numpy as np

from src.inference.monitoring.baseline import BaselineStore
from src.inference.monitoring.drift import PsiKsDriftDetector
from src.inference.monitoring.metrics import PredictionMetricsRecorder
from src.inference.monitoring.retraining_policy import RetrainingTriggerPolicy
from src.inference.monitoring.reviewer_metrics import compute_reviewer_metrics


def test_prediction_metrics_recorder_counts_and_latency() -> None:
    rec = PredictionMetricsRecorder()
    rec.record_prediction("fusion@1", "high", 0.012)
    rec.record_gate_rejection("face", "blur")
    rec.record_error("fusion@1", "emit")
    assert rec.predictions[("fusion@1", "high")] == 1
    assert rec.gate_rejections[("face", "blur")] == 1
    assert rec.errors[("fusion@1", "emit")] == 1
    assert len(rec.latencies_sec) == 1


def test_drift_detector_triggers_alert_on_artificial_shift() -> None:
    rng = np.random.default_rng(42)
    baseline = rng.normal(loc=0.5, scale=0.1, size=500)
    stable = rng.normal(loc=0.5, scale=0.1, size=300)
    shifted = rng.normal(loc=0.82, scale=0.1, size=300)

    store = BaselineStore()
    store.set_baseline("cam-1", "fusion", baseline)
    for val in shifted[:10]:
        store.push_window_score("cam-1", "fusion", float(val))
    assert store.get_baseline("cam-1", "fusion") is not None
    assert store.get_window("cam-1", "fusion").size == 10

    detector = PsiKsDriftDetector(psi_threshold=0.2)
    no_drift = detector.evaluate(baseline, stable, camera_id="cam-1", modality="fusion")
    assert no_drift.alert is False
    assert no_drift.psi < 0.2

    with_drift = detector.evaluate(baseline, shifted, camera_id="cam-1", modality="fusion")
    assert with_drift.alert is True
    assert with_drift.psi > 0.2
    assert with_drift.ks > 0.5


def test_reviewer_metrics_includes_bias_note_and_no_recall() -> None:
    m = compute_reviewer_metrics(confirmed=18, rejected=2)
    assert m.reviewer_precision == 0.9
    assert m.hard_negative_rate == 0.1
    assert "ground truth" in m.bias_note


def test_retraining_policy_requires_admin_approval_and_detects_high_override() -> None:
    policy = RetrainingTriggerPolicy(sustained_drift_days=3, min_new_labels=200)
    dec = policy.evaluate_retraining(consecutive_drift_days=3, new_labels_count=10)
    assert dec.should_create_task is True
    assert dec.auto_retrain is False
    assert dec.status == "pending_admin_approval"

    sig = policy.evaluate_override_rate(
        auto_verified_total=40, auto_verified_overrides=5
    )
    assert sig.should_pause_auto_verify is True
    assert sig.override_rate == 0.125
