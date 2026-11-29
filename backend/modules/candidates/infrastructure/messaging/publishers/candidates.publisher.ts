import { Inject, Injectable } from '@nestjs/common';
import {
  BasePublisher,
  type OutboxEnqueuePort,
} from '../../../../../libs/infrastructure/messaging/publishers/base.publisher.js';
import { OUTBOX } from '../../../../../libs/infrastructure/messaging/outbox/outbox.entity.js';

@Injectable()
export class CandidatesPublisher extends BasePublisher {
  constructor(@Inject(OUTBOX) outbox: OutboxEnqueuePort) {
    super(outbox);
  }
}
