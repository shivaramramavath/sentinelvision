"""Prometheus prediction metrics per model version and band."""

from __future__ import annotations

import time
from collections import Counter

try:
    from prometheus_client import Counter as PromCounter
    from prometheus_client import Histogram as PromHistogram

    _PREDICTIONS_TOTAL = PromCounter(
        "ml_predictions_total",
        "Total emitted predictions by model version and band",
        ["model_version", "band"],
    )
    _PREDICTION_ERRORS_TOTAL = PromCounter(
        "ml_prediction_errors_total",
        "Total prediction errors by model version and stage",
        ["model_version", "stage"],
    )
    _GATE_REJECTIONS_TOTAL = PromCounter(
        "ml_gate_rejections_total",
        "Total quality gate rejections by modality and reason",
        ["modality", "reason"],
    )
    _PREDICTION_LATENCY_SECONDS = PromHistogram(
        "ml_prediction_latency_seconds",
        "Prediction latency in seconds by model version and stage",
        ["model_version", "stage"],
    )
except Exception:  # pragma: no cover - optional dependency fallback
    _PREDICTIONS_TOTAL = None
    _PREDICTION_ERRORS_TOTAL = None
    _GATE_REJECTIONS_TOTAL = None
    _PREDICTION_LATENCY_SECONDS = None


class PredictionMetricsRecorder:
    """Records prediction volume, band mix, gate rejections, errors, and latency."""

    def __init__(self) -> None:
        self.predictions: Counter[tuple[str, str]] = Counter()
        self.errors: Counter[tuple[str, str]] = Counter()
        self.gate_rejections: Counter[tuple[str, str]] = Counter()
        self.latencies_sec: list[tuple[str, str, float]] = []

    def record_prediction(
        self, model_version: str, band: str, latency_sec: float = 0.0
    ) -> None:
        self.predictions[(model_version, band)] += 1
        self.latencies_sec.append((model_version, "emit", latency_sec))
        if _PREDICTIONS_TOTAL is not None:
            _PREDICTIONS_TOTAL.labels(model_version=model_version, band=band).inc()
        if _PREDICTION_LATENCY_SECONDS is not None:
            _PREDICTION_LATENCY_SECONDS.labels(
                model_version=model_version, stage="emit"
            ).observe(max(0.0, latency_sec))

    def record_gate_rejection(self, modality: str, reason: str) -> None:
        self.gate_rejections[(modality, reason)] += 1
        if _GATE_REJECTIONS_TOTAL is not None:
            _GATE_REJECTIONS_TOTAL.labels(modality=modality, reason=reason).inc()

    def record_error(self, model_version: str, stage: str) -> None:
        self.errors[(model_version, stage)] += 1
        if _PREDICTION_ERRORS_TOTAL is not None:
            _PREDICTION_ERRORS_TOTAL.labels(
                model_version=model_version, stage=stage
            ).inc()

    def timed(self, model_version: str, stage: str):
        return _StageTimer(self, model_version, stage)


class _StageTimer:
    def __init__(
        self, recorder: PredictionMetricsRecorder, model_version: str, stage: str
    ) -> None:
        self._recorder = recorder
        self._model_version = model_version
        self._stage = stage
        self._start = 0.0

    def __enter__(self) -> _StageTimer:
        self._start = time.perf_counter()
        return self

    def __exit__(self, exc_type, _exc, _tb) -> None:
        elapsed = time.perf_counter() - self._start
        self._recorder.latencies_sec.append((self._model_version, self._stage, elapsed))
        if _PREDICTION_LATENCY_SECONDS is not None:
            _PREDICTION_LATENCY_SECONDS.labels(
                model_version=self._model_version, stage=self._stage
            ).observe(elapsed)
        if exc_type is not None:
            self._recorder.record_error(self._model_version, self._stage)


DEFAULT_PREDICTION_METRICS = PredictionMetricsRecorder()
