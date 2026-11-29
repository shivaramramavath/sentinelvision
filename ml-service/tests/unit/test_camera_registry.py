"""Unit tests for CameraDiscoveryClient and CameraRegistry."""

from __future__ import annotations

import uuid

import httpx
import pytest

from src.core.base_worker import BaseWorker
from src.core.types.events import CameraEventsV1
from src.workers.sampler.camera_registry import (
    ActiveCamera,
    CameraDiscoveryClient,
    CameraRegistry,
)


class DummyWorker(BaseWorker):
    def __init__(self, camera: ActiveCamera) -> None:
        super().__init__(camera.id)
        self.camera = camera
        self.stopped_called = False

    async def run_once(self) -> None:
        await self._sleep()

    async def _sleep(self) -> None:
        import asyncio

        await asyncio.sleep(0.05)

    async def stop(self) -> None:
        self.stopped_called = True
        await super().stop()


def make_mock_client(pages: list[list[dict]]) -> httpx.AsyncClient:
    idx = {"i": 0}

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers.get("x-service-token") == "secret-tok"
        i = min(idx["i"], len(pages) - 1)
        idx["i"] += 1
        return httpx.Response(200, json=pages[i])

    return httpx.AsyncClient(transport=httpx.MockTransport(handler))


@pytest.mark.anyio
async def test_registry_filters_online_consented_and_respects_cap() -> None:
    client = make_mock_client(
        [
            [
                {"id": "cam-1", "name": "Gate", "status": "online", "clockOffsetMs": 12},
                {"id": "cam-2", "name": "Hall", "status": "offline"},
                {"id": "cam-3", "name": "Lobby", "status": "online"},
                {"id": "cam-4", "name": "Unconsented", "status": "online", "aiEligible": False},
            ]
        ]
    )
    discovery = CameraDiscoveryClient(
        "http://localhost:4000", "secret-tok", "rtsp://localhost:8554", http_client=client
    )
    registry = CameraRegistry(discovery, DummyWorker, max_cameras=1)

    await registry.sync_from_api()
    assert registry.active_camera_ids == ["cam-1"]
    worker = registry.get_worker("cam-1")
    assert isinstance(worker, DummyWorker)
    assert worker.camera.ai_rtsp_url == "rtsp://localhost:8554/cam_cam-1_ai"
    assert worker.camera.clock_offset_ms == 12
    await registry.stop_all()
    await client.aclose()


@pytest.mark.anyio
async def test_registry_removes_worker_on_offline_and_consent_revoked() -> None:
    client = make_mock_client(
        [
            [{"id": "cam-1", "name": "Gate", "status": "online"}],
            [],  # consent revoked -> no longer returned by /internal/cameras/active
            [{"id": "cam-1", "name": "Gate", "status": "online"}],
        ]
    )
    discovery = CameraDiscoveryClient(
        "http://localhost:4000", "secret-tok", "rtsp://localhost:8554", http_client=client
    )
    registry = CameraRegistry(discovery, DummyWorker, max_cameras=4)

    await registry.sync_from_api()
    assert registry.active_camera_ids == ["cam-1"]
    w1 = registry.get_worker("cam-1")

    # CONSENT_CHANGED where API no longer lists cam-1 -> worker stopped and removed.
    await registry.handle_camera_event(
        CameraEventsV1(
            schemaVersion=1,
            eventId=uuid.uuid4(),
            ts=1732870000000,
            cameraId="cam-1",
            eventType="CONSENT_CHANGED",
        )
    )
    assert registry.active_camera_ids == []
    assert isinstance(w1, DummyWorker) and w1.stopped_called is True

    # ONLINE event adds it back when API lists it again.
    await registry.handle_camera_event(
        CameraEventsV1(
            schemaVersion=1,
            eventId=uuid.uuid4(),
            ts=1732870001000,
            cameraId="cam-1",
            eventType="ONLINE",
        )
    )
    assert registry.active_camera_ids == ["cam-1"]

    # OFFLINE event removes it immediately without needing API call.
    await registry.handle_camera_event(
        CameraEventsV1(
            schemaVersion=1,
            eventId=uuid.uuid4(),
            ts=1732870002000,
            cameraId="cam-1",
            eventType="OFFLINE",
        )
    )
    assert registry.active_camera_ids == []
    await client.aclose()
