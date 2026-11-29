"""Camera discovery via internal API + Kafka camera.events and worker registry."""

from __future__ import annotations

import asyncio
import json
import logging
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

import httpx
from confluent_kafka import Consumer, KafkaError

from src.core.base_worker import BaseWorker
from src.core.types.events import CameraEventsV1, validate_event

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ActiveCamera:
    id: str
    name: str
    status: str
    ai_rtsp_url: str
    clock_offset_ms: int = 0


class CameraDiscoveryClient:
    """Fetches consented AI-eligible cameras from GET /api/v1/internal/cameras/active."""

    def __init__(
        self,
        api_base_url: str,
        service_token: str,
        mediamtx_rtsp_url: str = "rtsp://localhost:8554",
        *,
        http_client: httpx.AsyncClient | None = None,
    ) -> None:
        self._base_url = api_base_url.rstrip("/")
        self._service_token = service_token
        self._mediamtx_rtsp_url = mediamtx_rtsp_url.rstrip("/")
        self._external_client = http_client

    async def fetch_active_cameras(self) -> list[ActiveCamera]:
        url = f"{self._base_url}/api/v1/internal/cameras/active"
        headers = {"x-service-token": self._service_token}
        if self._external_client is not None:
            resp = await self._external_client.get(url, headers=headers, timeout=10.0)
        else:
            async with httpx.AsyncClient(timeout=10.0) as client:
                resp = await client.get(url, headers=headers)
        resp.raise_for_status()
        payload = resp.json()
        items = payload.get("data", payload) if isinstance(payload, dict) else payload

        cameras: list[ActiveCamera] = []
        for item in items:
            cam_id = str(item["id"])
            status = str(item.get("status", "offline")).lower()
            ai_eligible = item.get("aiEligible", True)
            if not ai_eligible or status != "online":
                continue
            rtsp_url = item.get("aiRtspUrl") or f"{self._mediamtx_rtsp_url}/cam_{cam_id}_ai"
            cameras.append(
                ActiveCamera(
                    id=cam_id,
                    name=str(item.get("name", cam_id)),
                    status=status,
                    ai_rtsp_url=str(rtsp_url),
                    clock_offset_ms=int(item.get("clockOffsetMs") or 0),
                )
            )
        return cameras


class CameraRegistry:
    """Maintains running per-camera workers up to a configured process cap."""

    def __init__(
        self,
        discovery_client: CameraDiscoveryClient,
        worker_factory: Callable[[ActiveCamera], BaseWorker],
        *,
        max_cameras: int = 32,
    ) -> None:
        self._discovery = discovery_client
        self._worker_factory = worker_factory
        self._max_cameras = max(1, max_cameras)
        self._workers: dict[str, BaseWorker] = {}
        self._cameras: dict[str, ActiveCamera] = {}
        self._lock = asyncio.Lock()

    @property
    def active_camera_ids(self) -> list[str]:
        return list(self._workers.keys())

    def get_worker(self, camera_id: str) -> BaseWorker | None:
        return self._workers.get(camera_id)

    def workers(self) -> list[BaseWorker]:
        return list(self._workers.values())

    async def sync_from_api(self) -> None:
        desired = await self._discovery.fetch_active_cameras()
        desired_map = {cam.id: cam for cam in desired}

        async with self._lock:
            # Stop workers for cameras no longer online or no longer consented.
            for cam_id in list(self._workers.keys()):
                if cam_id not in desired_map:
                    worker = self._workers.pop(cam_id)
                    self._cameras.pop(cam_id, None)
                    await worker.stop()
                    logger.info("Removed camera worker %s (offline or unconsented)", cam_id)

            # Start workers for newly eligible online cameras within cap.
            for cam_id, cam in desired_map.items():
                existing = self._workers.get(cam_id)
                if existing is not None:
                    prev = self._cameras.get(cam_id)
                    if prev != cam:
                        await existing.stop()
                        new_worker = self._worker_factory(cam)
                        self._workers[cam_id] = new_worker
                        self._cameras[cam_id] = cam
                        await new_worker.start()
                        logger.info("Restarted camera worker %s after config update", cam_id)
                    continue

                if len(self._workers) >= self._max_cameras:
                    logger.warning(
                        "Max cameras cap (%d) reached; skipping camera %s",
                        self._max_cameras,
                        cam_id,
                    )
                    continue

                worker = self._worker_factory(cam)
                self._workers[cam_id] = worker
                self._cameras[cam_id] = cam
                await worker.start()
                logger.info("Started camera worker %s (%s)", cam_id, cam.ai_rtsp_url)

    async def handle_camera_event(self, event: CameraEventsV1) -> None:
        if event.eventType == "OFFLINE":
            async with self._lock:
                worker = self._workers.pop(event.cameraId, None)
                self._cameras.pop(event.cameraId, None)
                if worker is not None:
                    await worker.stop()
                    logger.info("Stopped camera worker %s on OFFLINE event", event.cameraId)
            return

        # For ONLINE, CONFIG_UPDATED, and CONSENT_CHANGED, re-query authoritative API.
        await self.sync_from_api()

    async def stop_all(self) -> None:
        async with self._lock:
            for cam_id, worker in list(self._workers.items()):
                await worker.stop()
                logger.info("Stopped camera worker %s on shutdown", cam_id)
            self._workers.clear()
            self._cameras.clear()


class CameraEventsConsumer:
    """Subscribes to Kafka `camera.events` and updates CameraRegistry."""

    def __init__(
        self,
        brokers: str,
        registry: CameraRegistry,
        *,
        group_id: str = "sentinelvision-sampler-discovery",
        consumer_factory: Callable[[dict[str, Any]], Any] | None = None,
    ) -> None:
        self._registry = registry
        self._running = False
        self._config: dict[str, Any] = {
            "bootstrap.servers": ",".join(b.strip() for b in brokers.split(",") if b.strip()),
            "group.id": group_id,
            "auto.offset.reset": "latest",
            "enable.auto.commit": True,
        }
        factory = consumer_factory or Consumer
        self._consumer = factory(self._config)

    async def run(self) -> None:
        self._running = True
        self._consumer.subscribe(["camera.events"])
        try:
            while self._running:
                msg = await asyncio.to_thread(self._consumer.poll, 0.5)
                if msg is None:
                    continue
                if msg.error():
                    if msg.error().code() != KafkaError._PARTITION_EOF:
                        logger.warning("Kafka camera.events error: %s", msg.error())
                    continue
                try:
                    raw = json.loads(msg.value().decode("utf-8"))
                    evt = validate_event("camera.events", raw)
                    if isinstance(evt, CameraEventsV1):
                        await self._registry.handle_camera_event(evt)
                except Exception:
                    logger.exception("Failed to process camera.events message")
        finally:
            self._consumer.close()

    def stop(self) -> None:
        self._running = False
