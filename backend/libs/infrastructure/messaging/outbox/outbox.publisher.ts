import { Injectable } from '@nestjs/common';
import type { TxContext } from '../../database/transactions/unit-of-work.interface.js';
import type { IOutbox, OutboxInput } from './outbox.entity.js';
import { OutboxRepository } from './outbox.repository.js';

@Injectable()
export class OutboxPublisher implements IOutbox {
  constructor(private readonly repo: OutboxRepository) {}

  async add(msg: OutboxInput, ctx?: TxContext): Promise<void> {
    await this.repo.insert(msg, ctx);
  }
}
