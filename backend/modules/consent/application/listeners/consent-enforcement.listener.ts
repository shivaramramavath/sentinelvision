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
import { Role } from '../../../users/domain/enums/user.enums.js';
import {
  CONSENT_EVENTS,
  type ConsentExpiring,
  type ConsentRevoked,
} from '../../domain/events/consent.events.js';

const KAFKA_CAMERA_EVENTS_TOPIC = 'camera.events';

@Injectable()
export class ConsentEnforcementListener {
  constructor(
    @Inject(EVENT_PUBLISHER) private readonly kafka: IEventPublisher,
    @Inject(REALTIME_PUBLISHER) private readonly realtime: IRealtimePublisher,
  ) {}

  @OnEvent(CONSENT_EVENTS.Revoked)
  async onRevoked(event: ConsentRevoked): Promise<void> {
    const kafkaPayload = {
      schemaVersion: 1 as const,
      eventId: crypto.randomUUID(),
      ts: Date.now(),
      cameraId: event.cameraId,
      eventType: 'OFFLINE',
      reason: 'consent_revoked',
    };

    await Promise.all([
      this.kafka.publish(
        KAFKA_CAMERA_EVENTS_TOPIC,
        event.cameraId,
        kafkaPayload,
      ),
      this.realtime.emitToRole(Role.SuperAdmin, REALTIME_EVENTS.AlertNew, {
        type: 'consent.revoked',
        cameraId: event.cameraId,
        consentId: event.consentId,
        reason: event.reason ?? 'Consent revoked',
        at: event.occurredAt.toISOString(),
      }),
    ]);
  }

  @OnEvent(CONSENT_EVENTS.Expiring)
  async onExpiring(event: ConsentExpiring): Promise<void> {
    await this.realtime.emitToRole(Role.SuperAdmin, REALTIME_EVENTS.AlertNew, {
      type: 'consent.expiring',
      cameraId: event.cameraId,
      consentId: event.consentId,
      validTo: event.validTo.toISOString(),
      daysRemaining: event.daysRemaining,
    });
  }
}
