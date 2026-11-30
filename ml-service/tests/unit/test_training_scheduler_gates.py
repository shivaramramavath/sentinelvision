import numpy as np

from src.workers.training.fusion_job import FusionRetrainer, mix_with_replay
from src.workers.training.gates import EvalMetrics, GateRunner
from src.workers.training.gpu_lease import GpuLease
from src.workers.training.pending_registry import register_pending_artifact
from src.workers.training.reid_job import ReidFineTuner
from src.workers.training.scheduler import TrainingScheduler


def test_scheduler_skips_on_low_label_counts_and_runs_when_met() -> None:
    sched = TrainingScheduler(min_fusion_labels=50, min_reid_labels=200, min_reid_cases=10)
    low = sched.decide(
        model="fusion",
        new_gold_labels=12,
        distinct_cases=3,
        days_since_training=10,
        drift_alert=False,
    )
    assert low.action == "skip"
    assert "not enough labels" in low.reason

    ok = sched.decide(
        model="reid",
        new_gold_labels=250,
        distinct_cases=12,
        days_since_training=7,
        drift_alert=False,
    )
    assert ok.action == "run"


def test_gates_reject_frozen_regression_and_register_only_when_passed() -> None:
    runner = GateRunner(max_ece=0.05, tolerance=0.005)
    active = EvalMetrics(
        frozen_test_score=0.90,
        recent_holdout_score=0.82,
        ece=0.03,
        per_camera_scores={"cam-1": 0.88},
    )
    regressed = EvalMetrics(
        frozen_test_score=0.85,
        recent_holdout_score=0.86,
        ece=0.03,
        per_camera_scores={"cam-1": 0.88},
    )
    fail_report = runner.check(regressed, active)
    assert fail_report.passed is False
    assert fail_report.frozen_test_ok is False
    reg_fail = register_pending_artifact(model_version="fusion@2", gate_report=fail_report)
    assert reg_fail.registered is False

    improved = EvalMetrics(
        frozen_test_score=0.905,
        recent_holdout_score=0.87,
        ece=0.025,
        per_camera_scores={"cam-1": 0.89},
    )
    pass_report = runner.check(improved, active)
    assert pass_report.passed is True
    reg_ok = register_pending_artifact(model_version="fusion@2", gate_report=pass_report)
    assert reg_ok.registered is True
    assert reg_ok.status == "pending"


def test_replay_prevents_forgetting_and_gpu_lease_pauses_on_live_latency() -> None:
    rng = np.random.default_rng(7)
    replay_x = rng.normal(loc=-1.0, scale=0.4, size=(40, 2))
    replay_y = np.zeros(40)
    new_x = rng.normal(loc=1.0, scale=0.4, size=(20, 2))
    new_y = np.ones(20)

    x_mix, _ = mix_with_replay(new_x, new_y, replay_x, replay_y, replay_ratio=0.5)
    assert len(x_mix) == 30

    retrainer = FusionRetrainer(replay_ratio=0.5, epochs=60)
    res = retrainer.fit(
        dataset_version="ds-1",
        new_x=new_x,
        new_y=new_y,
        replay_x=replay_x,
        replay_y=replay_y,
    )
    assert res.replay_samples == 10

    lease = GpuLease()
    tuner = ReidFineTuner(lease, lr=2e-5)
    run = tuner.fit(
        owner_id="job-1",
        dataset_version="ds-1",
        val_losses=[0.5, 0.4, 0.45],
        live_p95_fn=lambda: 350.0,
    )
    assert run.paused_for_live_latency is True
    assert run.epochs_completed == 0
