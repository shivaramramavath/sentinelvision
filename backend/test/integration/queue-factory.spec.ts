import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConfigurationModule } from '../../libs/configuration/configuration.module.js';
import { DatabaseModule } from '../../libs/infrastructure/database/database.module.js';
import { MessagingModule } from '../../libs/infrastructure/messaging/messaging.module.js';
import {
  DEFAULT_QUEUE_JOB_OPTIONS,
  QueueFactory,
} from '../../libs/infrastructure/messaging/queue/queue.factory.js';
import {
  getQueueToken,
  QUEUE_NAMES,
} from '../../libs/infrastructure/messaging/queue/queue-names.js';
import { createTestNamespace } from '../support/namespace.js';

describe('QueueFactory & MessagingModule (real Redis)', () => {
  const ns = createTestNamespace();
  let factory: QueueFactory;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ConfigurationModule, DatabaseModule, MessagingModule],
    }).compile();

    factory = moduleRef.get(QueueFactory);
    for (const name of Object.values(QUEUE_NAMES)) {
      expect(moduleRef.get(getQueueToken(name))).toBeDefined();
    }
  });

  afterAll(async () => {
    await factory.onModuleDestroy();
  });

  it('creates queues with default retry, backoff, and retention options', async () => {
    const queue = factory.create(`${ns.runId}-test-queue`, `bull:${ns.runId}`);
    expect(queue.opts.defaultJobOptions).toEqual(DEFAULT_QUEUE_JOB_OPTIONS);

    const job = await queue.add('ping', { ok: true });
    expect(job.id).toBeTruthy();
    expect(job.opts.attempts).toBe(5);
    await queue.obliterate({ force: true });
  });
});
