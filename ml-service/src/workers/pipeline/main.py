"""Pipeline consumer worker entrypoint (`python -m src.workers.pipeline`)."""

from __future__ import annotations

import logging
import signal
import threading
import time

import redis

from src.config.settings import Settings, get_settings
from src.inference.pipeline.gate.config import load_gate_config
from src.inference.pipeline.gate.quality import build_body_gate, build_face_gate
from src.inference.pipeline.pipeline_factory import PipelineFactory
from src.infrastructure.kafka_producer import KafkaProducerAdapter
from src.models.registry.setup import build_default_registry
from src.workers.pipeline.batcher import DynamicBatcher
from src.workers.pipeline.consumer import KafkaConsumerAdapter
from src.workers.pipeline.embed_schedule import TimedEmbedSchedule
from src.workers.pipeline.frame_handler import FrameEventHandler
from src.workers.pipeline.idempotency import IdempotencyService
from src.workers.pipeline.retry_dlq import RetryDlqHandler
from src.workers.pipeline.track_state import TrackStateStore
from src.workers.pipeline.tracker_registry import TrackerRegistry

logger = logging.getLogger(__name__)


def run_pipeline_worker(settings: Settings | None = None) -> None:
    cfg = settings or get_settings()
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )

    redis_client = redis.from_url(cfg.redis_url, socket_connect_timeout=2, socket_timeout=2)
    idempotency = IdempotencyService(redis_client)
    publisher = KafkaProducerAdapter(cfg.kafka_brokers, client_id="sentinelvision-pipeline")
    retry_dlq = RetryDlqHandler(brokers=cfg.kafka_brokers)

    registry = build_default_registry(cfg)
    gate_cfg = load_gate_config()
    tracker_registry = TrackerRegistry(max_trackers=128)
    track_store = TrackStateStore(max_unseen_ms=120_000)

    pipeline = PipelineFactory.build(
        redis_reader=redis_client,
        person_detector=registry.get("person_detector"),
        face_detector=registry.get("face_detector"),
        pose_estimator=registry.get("pose_estimator"),
        face_gate=build_face_gate(gate_cfg),
        body_gate=build_body_gate(gate_cfg),
        tracker_registry=tracker_registry,
        track_store=track_store,
        publisher=publisher,
        face_embedder=registry.get("face_embedder"),
        body_embedder=registry.get("body_embedder"),
        embed_schedule=TimedEmbedSchedule(),
        batcher=DynamicBatcher(
            max_batch_size=cfg.batch_size,
            max_wait_ms=cfg.batch_max_wait_ms,
            fp16=cfg.fp16,
        ),
    )
    handler = FrameEventHandler(idempotency, pipeline)
    consumer = KafkaConsumerAdapter(cfg.kafka_brokers, handler, retry_dlq)

    stop_event = threading.Event()

    def _on_signal(_signum: int, _frame: object) -> None:
        logger.info("Shutdown signal received; stopping pipeline consumer...")
        stop_event.set()
        consumer.stop()

    signal.signal(signal.SIGINT, _on_signal)
    signal.signal(signal.SIGTERM, _on_signal)

    def _sweeper_loop() -> None:
        while not stop_event.wait(30.0):
            evicted = track_store.sweep_expired(int(time.time() * 1000))
            if evicted:
                logger.info("Swept %d expired TrackStates (>2 min unseen)", evicted)

    sweeper = threading.Thread(target=_sweeper_loop, name="track-sweeper", daemon=True)
    sweeper.start()

    try:
        consumer.run_forever()
    finally:
        stop_event.set()
        retry_dlq.close()
        publisher.close()
        redis_client.close()
        logger.info("Pipeline worker shutdown complete.")


def main() -> None:
    run_pipeline_worker()


if __name__ == "__main__":
    main()
