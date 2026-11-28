import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  DOMAIN_EVENT_BUS,
  type EventEnvelope,
  type IDomainEventBus,
} from '../../publishers/publisher.interface.js';
import type { OutboxMessage } from '../outbox.entity.js';
import type { IOutboxDispatcher } from './outbox-dispatcher.interface.js';

@Injectable()
export class DomainEventDispatcher implements IOutboxDispatcher {
  readonly type = 'domain.event' as const;

  constructor(
    @Optional()
    @Inject(DOMAIN_EVENT_BUS)
    private readonly bus?: IDomainEventBus,
  ) {}

  async dispatch(msg: OutboxMessage): Promise<void> {
    if (!this.bus) return;
    await this.bus.emit(
      msg.destination,
      msg.payload as unknown as EventEnvelope,
    );
  }
}
