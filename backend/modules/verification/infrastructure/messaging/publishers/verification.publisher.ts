import { Inject, Injectable, Optional } from '@nestjs/common';
import { EVENT_PUBLISHER } from '../../../../../libs/infrastructure/messaging/kafka/event-publisher.interface.js';
import {
  OUTBOX,
  type IOutbox,
} from '../../../../../libs/infrastructure/messaging/outbox/outbox.entity.js';
import {
  BasePublisher,
  type PublishChannels,
} from '../../../../../libs/infrastructure/messaging/publishers/base.publisher.js';
import type {
  IDomainEventBus,
  IEventPublisher,
  IRealtimePublisher,
} from '../../../../../libs/infrastructure/messaging/publishers/publisher.interface.js';
import { REALTIME_PUBLISHER } from '../../../../../libs/infrastructure/websocket/index.js';
import {
  SIGHTING_TRAIL_CHANGED_EVENT,
  type SightingTrailChangedEvent,
} from '../../../domain/events/verification.events.js';

@Injectable()
export class VerificationPublisher extends BasePublisher<SightingTrailChangedEvent> {
  protected readonly eventName = SIGHTING_TRAIL_CHANGED_EVENT;
  protected readonly schemaVersion = 1;

  constructor(
    @Optional() @Inject(EVENT_PUBLISHER) kafkaPublisher?: IEventPublisher,
    @Optional()
    @Inject(REALTIME_PUBLISHER)
    realtimePublisher?: IRealtimePublisher,
    @Optional() @Inject(OUTBOX) outbox?: IOutbox,
    @Optional() domainBus?: IDomainEventBus,
  ) {
    super(domainBus, kafkaPublisher, realtimePublisher, outbox);
  }

  protected validate(event: SightingTrailChangedEvent): void {
    if (!event.caseId || !event.sightingId) {
      throw new Error(
        'SightingTrailChangedEvent requires caseId and sightingId',
      );
    }
  }

  protected toPayload(
    event: SightingTrailChangedEvent,
  ): Record<string, unknown> {
    return { ...event };
  }

  protected channels(event: SightingTrailChangedEvent): PublishChannels {
    return {
      domain: true,
      realtime: {
        room: `case:${event.caseId}`,
        event: SIGHTING_TRAIL_CHANGED_EVENT,
      },
    };
  }
}
