import type { OutboxMessage, OutboxType } from '../outbox.entity.js';

export const OUTBOX_DISPATCHERS = Symbol('OUTBOX_DISPATCHERS');

export interface IOutboxDispatcher {
  readonly type: OutboxType;
  dispatch(msg: OutboxMessage): Promise<void>;
}
