"""Live Redis + Kafka integration tests for Phase 36 pipeline consumer."""

from __future__ import annotations

import json
import uuid

import cv2
import numpy as np
import pytest
import redis
from confluent_kafka import Consumer, Producer
from confluent_kafka.admin import AdminClient, NewTopic

from src.inference.pipeline.gate.chain import GateChain
from src.inference.pipeline.gate.predicate import GatePredicate
from src.inference.pipeline.pipeline_factory import PipelineFactory
from src.infrastructure.kafka_producer import KafkaProducerAdapter
from src.models.contracts import Box, FaceDet
from src.workers.pipeline.consumer import KafkaConsumerAdapter
from src.workers.pipeline.frame_handler import FrameEventHandler
from src.workers.pipeline.idempotency import IdempotencyService
from src.workers.pipeline.retry_dlq import RetryDlqHandler
from src.workers.pipeline.track_state import TrackStateStore
from src.workers.pipeline.tracker_registry import TrackerRegistry


class _StubPersonDetector:
    def detect(self, image: np.ndarray) -> list[Box]:
        del image
        return [Box(x1=20, y1=10, x2=100, y2=180, score=0.92)]


class _StubFaceDetector:
    def detect(self, image: np.ndarray) -> list[FaceDet]:
        del image
        return [
            FaceDet(
                x1=40,
                y1=15,
                x2=80,
                y2=55,
                score=0.9,
                landmarks=[(50, 30), (70, 30), (60, 40), (52, 48), (68, 48)],
                yaw=0.0,
                pitch=0.0,
                roll=0.0,
            )
        ]


class _StubEmbedder:
    embedding_dim = 512
    model_version = "stub@1"
    embedding_version = "stub@1"

    def embed(self, crops: np.ndarray) -> np.ndarray:
        return np.ones((len(crops), 512), dtype=np.float32)


class _PassPredicate(GatePredicate):
    name = "pass"

    def check(self, crop: np.ndarray, meta: dict) -> tuple[bool, float | None]:
        del crop, meta
        return (True, 0.85)


def _ensure_topics(brokers: str, topics: list[str]) -> None:
    admin = AdminClient({"bootstrap.servers": brokers})
    existing = set(admin.list_topics(timeout=5.0).topics.keys())
    missing = [
        NewTopic(t, num_partitions=1, replication_factor=1)
        for t in topics
        if t not in existing
    ]
    if missing:
        futures = admin.create_topics(missing)
        for fut in futures.values():
            try:
                fut.result(timeout=5.0)
            except Exception:
                pass


def test_pipeline_consumer_dedup_dlq_publish_and_restart_recovery() -> None:
    brokers = "localhost:9094"
    redis_client = redis.from_url("redis://127.0.0.1:6379/14")
    try:
        redis_client.ping()
    except Exception:
        pytest.skip("Local Redis on 127.0.0.1:6379 not reachable")

    run_id = uuid.uuid4().hex[:8]
    in_topic = f"test.{run_id}.frames.raw"
    dlq_topic = f"{in_topic}.dlq"
    out_topic = f"test.{run_id}.tracks.updated"
    _ensure_topics(brokers, [in_topic, dlq_topic, out_topic])

    img = np.full((200, 160, 3), 128, dtype=np.uint8)
    ok, buf = cv2.imencode(".jpg", img)
    assert ok

    cam_id = f"cam-{run_id}"
    redis_key = f"frame:{cam_id}:1732870000000"
    redis_client.setex(redis_key, 600, buf.tobytes())

    dup_event_id = str(uuid.uuid4())
    good_payload = json.dumps(
        {
            "schemaVersion": 1,
            "eventId": dup_event_id,
            "ts": 1732870000000,
            "cameraId": cam_id,
            "seq": 1,
            "redisKey": redis_key,
            "width": 160,
            "height": 200,
        }
    ).encode()

    restart_event_id = str(uuid.uuid4())
    restart_payload = json.dumps(
        {
            "schemaVersion": 1,
            "eventId": restart_event_id,
            "ts": 1732870001000,
            "cameraId": cam_id,
            "seq": 2,
            "redisKey": redis_key,
            "width": 160,
            "height": 200,
        }
    ).encode()

    raw_producer = Producer({"bootstrap.servers": brokers, "acks": "all"})
    raw_producer.produce(in_topic, key=cam_id.encode(), value=good_payload)
    raw_producer.produce(in_topic, key=cam_id.encode(), value=good_payload)  # duplicate
    raw_producer.produce(in_topic, key=cam_id.encode(), value=b"{malformed")  # poison
    raw_producer.produce(in_topic, key=cam_id.encode(), value=restart_payload)
    raw_producer.flush(5.0)

    publisher = KafkaProducerAdapter(brokers, client_id=f"test-pub-{run_id}")
    track_store = TrackStateStore()
    pipeline = PipelineFactory.build(
        redis_reader=redis_client,
        person_detector=_StubPersonDetector(),
        face_detector=_StubFaceDetector(),
        pose_estimator=None,
        face_gate=GateChain([_PassPredicate()], scorer=lambda _v: 0.9),
        body_gate=GateChain([_PassPredicate()], scorer=lambda _v: 0.8),
        tracker_registry=TrackerRegistry(),
        track_store=track_store,
        publisher=publisher,
        face_embedder=_StubEmbedder(),
        body_embedder=_StubEmbedder(),
        output_topic=out_topic,
    )
    idem = IdempotencyService(redis_client)
    handler = FrameEventHandler(idem, pipeline)
    retry_dlq = RetryDlqHandler(
        brokers=brokers,
        max_attempts=3,
        base_backoff_seconds=0.01,
    )

    group_id = f"ml-pipeline-it-{run_id}"
    adapter = KafkaConsumerAdapter(
        brokers,
        handler,
        retry_dlq,
        topics=[in_topic],
        group_id=group_id,
    )
    adapter._consumer.subscribe([in_topic])

    out_consumer = Consumer(
        {
            "bootstrap.servers": brokers,
            "group.id": f"out-check-{run_id}",
            "auto.offset.reset": "earliest",
        }
    )
    out_consumer.subscribe([out_topic, dlq_topic])

    try:
        # Process first 3 messages (valid + dup + poison), then simulate restart before 4th.
        processed = 0
        for _ in range(30):
            if adapter.poll_once(0.3):
                processed += 1
                if processed == 3:
                    break
        assert processed == 3
        adapter._consumer.close()

        # Restart new consumer in same group: 4th message (uncommitted) must still arrive.
        adapter2 = KafkaConsumerAdapter(
            brokers,
            handler,
            retry_dlq,
            topics=[in_topic],
            group_id=group_id,
        )
        adapter2._consumer.subscribe([in_topic])
        found_4th = False
        for _ in range(30):
            if adapter2.poll_once(0.3):
                found_4th = True
                break
        adapter2._consumer.close()
        assert found_4th is True

        publisher.flush(5.0)

        tracks_msgs: list[dict] = []
        dlq_msgs: list[dict] = []
        for _ in range(30):
            msg = out_consumer.poll(0.2)
            if msg is None or msg.error():
                continue
            body = json.loads(msg.value().decode())
            if msg.topic() == out_topic:
                tracks_msgs.append(body)
            elif msg.topic() == dlq_topic:
                dlq_msgs.append(body)
            if len(tracks_msgs) >= 2 and len(dlq_msgs) >= 1:
                break

        # 2 tracks.updated (seq 1 once despite dup, seq 2 after restart) + 1 DLQ.
        assert len(tracks_msgs) == 2
        assert tracks_msgs[0]["hasFace"] is True
        assert tracks_msgs[0]["trackId"] == tracks_msgs[1]["trackId"]
        assert len(dlq_msgs) == 1
        assert dlq_msgs[0]["attempts"] == 3
    finally:
        out_consumer.close()
        retry_dlq.close()
        publisher.close()
        redis_client.delete(redis_key, f"evt:{dup_event_id}", f"evt:{restart_event_id}")
        redis_client.close()
