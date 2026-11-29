"""PipelineFactory assembling the 6-stage detection, tracking, and publish pipeline."""

from __future__ import annotations

from src.inference.pipeline.gate.chain import GateChain
from src.inference.pipeline.runner import PipelineRunner
from src.inference.pipeline.stages.embed import EmbedStage
from src.inference.pipeline.stages.frame_load import FrameLoadStage, ISyncFrameReader
from src.inference.pipeline.stages.gate import GateStage
from src.inference.pipeline.stages.person_detect import PersonDetectStage
from src.inference.pipeline.stages.publish import PublishStage
from src.inference.pipeline.stages.track import TrackStage
from src.infrastructure.kafka_producer import IEventPublisher
from src.models.contracts import (
    IBodyEmbedder,
    IFaceDetector,
    IFaceEmbedder,
    IPersonDetector,
    IPoseEstimator,
)
from src.workers.pipeline.batcher import DynamicBatcher
from src.workers.pipeline.embed_schedule import EmbedSchedule, TimedEmbedSchedule
from src.workers.pipeline.track_state import TrackStateStore
from src.workers.pipeline.tracker_registry import TrackerRegistry


class PipelineFactory:
    """Assembles FrameLoad -> PersonDetect -> Track -> Gate -> Embed -> Publish."""

    @staticmethod
    def build(
        *,
        redis_reader: ISyncFrameReader,
        person_detector: IPersonDetector,
        face_detector: IFaceDetector | None,
        pose_estimator: IPoseEstimator | None,
        face_gate: GateChain,
        body_gate: GateChain,
        tracker_registry: TrackerRegistry,
        track_store: TrackStateStore,
        publisher: IEventPublisher,
        face_embedder: IFaceEmbedder | None = None,
        body_embedder: IBodyEmbedder | None = None,
        embed_schedule: EmbedSchedule | None = None,
        batcher: DynamicBatcher | None = None,
        output_topic: str = "tracks.updated",
    ) -> PipelineRunner:
        schedule = embed_schedule or TimedEmbedSchedule()
        return PipelineRunner(
            [
                FrameLoadStage(redis_reader),
                PersonDetectStage(person_detector, face_detector),
                TrackStage(tracker_registry),
                GateStage(face_gate, body_gate, track_store, pose_estimator=pose_estimator),
                EmbedStage(
                    schedule,
                    track_store,
                    face_embedder=face_embedder,
                    body_embedder=body_embedder,
                    batcher=batcher,
                ),
                PublishStage(publisher, topic=output_topic),
            ]
        )
