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
  SIGHTING_CHANGED_EVENT,
  type SightingChangedEvent,
} from '../../../domain/events/sighting-changed.event.js';

@Injectable()
export class SightingsPublisher extends BasePublisher<SightingChangedEvent> {
  protected readonly eventName = SIGHTING_CHANGED_EVENT;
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

  protected validate(event: SightingChangedEvent): void {
    if (!event.sightingId || !event.caseId) {
      throw new Error('SightingChangedEvent requires sightingId and caseId');
    }
  }

  protected toPayload(event: SightingChangedEvent): Record<string, unknown> {
    return { ...event };
  }

  protected channels(event: SightingChangedEvent): PublishChannels {
    return {
      domain: true,
      realtime: {
        room: `case:${event.caseId}`,
        event: SIGHTING_CHANGED_EVENT,
      },
    };
  }
}
