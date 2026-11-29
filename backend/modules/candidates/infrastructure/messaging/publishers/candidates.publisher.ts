import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  BasePublisher,
  type PublishChannels,
} from '../../../../../libs/infrastructure/messaging/publishers/base.publisher.js';
import type {
  IDomainEventBus,
  IEventPublisher,
} from '../../../../../libs/infrastructure/messaging/publishers/publisher.interface.js';
import {
  OUTBOX,
  type IOutbox,
} from '../../../../../libs/infrastructure/messaging/outbox/outbox.entity.js';
import { EVENT_PUBLISHER } from '../../../../../libs/infrastructure/messaging/kafka/event-publisher.interface.js';
import {
  CANDIDATE_CREATED_EVENT,
  type CandidateCreatedEvent,
} from '../../../domain/events/candidate-created.event.js';

@Injectable()
export class CandidatesPublisher extends BasePublisher<CandidateCreatedEvent> {
  protected readonly eventName = CANDIDATE_CREATED_EVENT;
  protected readonly schemaVersion = 1;

  constructor(
    @Optional() @Inject(EVENT_PUBLISHER) kafkaPublisher?: IEventPublisher,
    @Optional() @Inject(OUTBOX) outbox?: IOutbox,
    @Optional() domainBus?: IDomainEventBus,
  ) {
    super(domainBus, kafkaPublisher, undefined, outbox);
  }

  protected validate(event: CandidateCreatedEvent): void {
    if (!event.candidateId || !event.caseId) {
      throw new Error('CandidateCreatedEvent requires candidateId and caseId');
    }
  }

  protected toPayload(event: CandidateCreatedEvent): Record<string, unknown> {
    return { ...event };
  }

  protected channels(event: CandidateCreatedEvent): PublishChannels {
    return {
      domain: true,
      kafka: { topic: 'candidates.emitted', key: event.caseId },
    };
  }
}
