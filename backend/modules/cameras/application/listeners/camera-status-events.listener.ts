import crypto from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  EVENT_PUBLISHER,
  type IEventPublisher,
} from '../../../../libs/infrastructure/messaging/kafka/event-publisher.interface.js';
import {
  type IRealtimePublisher,
  REALTIME_EVENTS,
  REALTIME_PUBLISHER,
} from '../../../../libs/infrastructure/websocket/index.js';
import { CameraStatus } from '../../domain/enums/camera.enums.js';
import {
  CAMERA_EVENTS,
  CameraStatusChanged,
} from '../../domain/events/camera.events.js';

const KAFKA_CAMERA_EVENTS_TOPIC = 'camera.events';

@Injectable()
export class CameraStatusEventsListener {
  constructor(
    @Inject(REALTIME_PUBLISHER)
    private readonly realtime: IRealtimePublisher,
    @Inject(EVENT_PUBLISHER)
    private readonly kafka: IEventPublisher,
  ) {}

  @OnEvent(CAMERA_EVENTS.StatusChanged)
  async onStatusChanged(event: CameraStatusChanged): Promise<void> {
    const socketPayload = {
      cameraId: event.cameraId,
      from: event.from,
      to: event.to,
      at: event.at,
    };

    const kafkaPayload = {
      schemaVersion: 1 as const,
      eventId: crypto.randomUUID(),
      ts: Date.now(),
      cameraId: event.cameraId,
      eventType: event.to === CameraStatus.Online ? 'ONLINE' : 'OFFLINE',
    };

    await Promise.all([
      this.realtime.emitToRoom(
        `camera:${event.cameraId}`,
        REALTIME_EVENTS.CameraStatus,
        socketPayload,
      ),
      this.realtime.emitToAll(REALTIME_EVENTS.CameraStatus, socketPayload),
      this.kafka.publish(
        KAFKA_CAMERA_EVENTS_TOPIC,
        event.cameraId,
        kafkaPayload,
      ),
    ]);
  }
}
