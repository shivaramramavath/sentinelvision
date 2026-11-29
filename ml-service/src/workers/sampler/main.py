"""Sampler worker entrypoint: camera discovery, per-camera workers, metrics, SIGTERM."""

from __future__ import annotations

import asyncio
import logging
import signal

from prometheus_client import start_http_server

from src.config.settings import Settings, get_settings
from src.infrastructure.kafka_producer import KafkaProducerAdapter
from src.infrastructure.redis.client import create_redis_client
from src.infrastructure.redis_frame_store import RedisFrameStore
from src.workers.sampler.camera_registry import (
    ActiveCamera,
    CameraDiscoveryClient,
    CameraEventsConsumer,
    CameraRegistry,
)
from src.workers.sampler.frame_store import CameraWorker
from src.workers.sampler.motion_gate import MotionGate
from src.workers.sampler.sampling_policy import AdaptiveSamplingPolicy
from src.workers.sampler.stream_reader import StreamReader

logger = logging.getLogger(__name__)


async def run_sampler(settings: Settings | None = None, *, metrics_port: int = 9108) -> None:
    cfg = settings or get_settings()
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s [%(name)s] %(message)s",
    )
    start_http_server(metrics_port)
    logger.info("Sampler Prometheus metrics listening on :%d", metrics_port)

    redis_client = create_redis_client(cfg)
    frame_store = RedisFrameStore(redis_client)
    publisher = KafkaProducerAdapter(
        cfg.kafka_brokers,
        max_queue_messages=cfg.sampler_kafka_queue_max,
    )
    policy = AdaptiveSamplingPolicy(motion_threshold=cfg.sampler_motion_threshold)
    discovery = CameraDiscoveryClient(
        str(cfg.api_base_url),
        cfg.ml_service_token.get_secret_value(),
        cfg.mediamtx_rtsp_url,
    )

    def make_worker(cam: ActiveCamera) -> CameraWorker:
        return CameraWorker(
            cam,
            reader=StreamReader(
                cam.id,
                cam.ai_rtsp_url,
                clock_offset_ms=cam.clock_offset_ms,
            ),
            motion_gate=MotionGate(
                threshold=cfg.sampler_motion_threshold,
                keepalive_seconds=cfg.sampler_keepalive_seconds,
            ),
            policy=policy,
            frame_store=frame_store,
            publisher=publisher,
            ttl_seconds=cfg.sampler_frame_ttl_seconds,
            redis_latency_budget_ms=cfg.sampler_redis_latency_budget_ms,
            metrics_interval_seconds=cfg.sampler_metrics_interval_seconds,
        )

    registry = CameraRegistry(
        discovery,
        make_worker,
        max_cameras=cfg.sampler_max_cameras,
    )
    events_consumer = CameraEventsConsumer(cfg.kafka_brokers, registry)

    stop_event = asyncio.Event()
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, stop_event.set)
        except NotImplementedError:
            # Windows event loops do not support add_signal_handler; signal.signal handles it.
            signal.signal(sig, lambda *_args: loop.call_soon_threadsafe(stop_event.set))

    try:
        await registry.sync_from_api()
    except Exception:
        logger.warning("Initial camera discovery failed; will retry in background")

    consumer_task = asyncio.create_task(events_consumer.run(), name="camera-events-consumer")

    async def periodic_sync() -> None:
        while not stop_event.is_set():
            try:
                await asyncio.wait_for(
                    stop_event.wait(),
                    timeout=cfg.sampler_metrics_interval_seconds,
                )
            except TimeoutError:
                try:
                    await registry.sync_from_api()
                except Exception:
                    logger.warning("Periodic camera discovery sync failed")

    sync_task = asyncio.create_task(periodic_sync(), name="camera-periodic-sync")

    await stop_event.wait()
    logger.info("Shutdown signal received; stopping sampler gracefully...")

    events_consumer.stop()
    sync_task.cancel()
    consumer_task.cancel()
    await asyncio.gather(sync_task, consumer_task, return_exceptions=True)
    await registry.stop_all()
    publisher.close()
    await frame_store.close()
    logger.info("Sampler shutdown complete.")


def main() -> None:
    asyncio.run(run_sampler())


if __name__ == "__main__":
    main()
