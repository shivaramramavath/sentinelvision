import { Injectable } from '@nestjs/common';
import { QueueFactory } from '../../queue/queue.factory.js';
import type { OutboxMessage } from '../outbox.entity.js';
import type { IOutboxDispatcher } from './outbox-dispatcher.interface.js';

@Injectable()
export class QueueDispatcher implements IOutboxDispatcher {
  readonly type = 'queue.job' as const;

  constructor(private readonly queueFactory: QueueFactory) {}

  async dispatch(msg: OutboxMessage): Promise<void> {
    const queue = this.queueFactory.create(msg.destination);
    await queue.add(msg.destination, msg.payload, { jobId: msg.messageId });
  }
}
