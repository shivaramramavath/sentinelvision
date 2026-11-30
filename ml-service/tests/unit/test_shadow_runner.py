from src.inference.shadow.recorder import ShadowRecorder
from src.inference.shadow.runner import ShadowRunner


def test_shadow_runner_never_emits_and_records_agreement() -> None:
    recorder = ShadowRecorder()
    runner = ShadowRunner(
        "reid@2",
        score_fn=lambda x: float(x["score"]),
        recorder=recorder,
        emit_threshold=0.7,
    )
    assert runner.emits_candidates is False
    assert runner.writes_vectors is False

    r1 = runner.run({"score": 0.85}, crop_id="c1", camera_id="cam-1", active_score=0.80)
    r2 = runner.run({"score": 0.40}, crop_id="c2", camera_id="cam-1", active_score=0.75)
    assert r1.agree is True
    assert r2.agree is False

    agg = recorder.aggregate("reid@2")
    assert agg.total == 2
    assert agg.agreement_rate == 0.5
    assert agg.would_emit == 1
    assert agg.active_emit == 2
    assert "cam-1" in agg.per_camera
