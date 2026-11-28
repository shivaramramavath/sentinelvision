import { type ConnectionOptions, type Job, Queue, QueueEvents } from 'bullmq';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadEnv } from '../../libs/configuration/env.schema.js';
import { BaseProcessor } from '../../libs/infrastructure/messaging/processors/base.processor.js';
import { createRedisOptions } from '../../libs/infrastructure/redis/redis.config.js';
import { createTestNamespace } from '../support/namespace.js';

class FlakyTestProcessor extends BaseProcessor<{ id: string }> {
  attemptsSeen = 0;
  finalFailures = 0;

  protected async handle(job: Job<{ id: string }>): Promise<void> {
    this.attemptsSeen++;
    if (job.data.id === 'always-fail') {
      throw new Error('permanent error');
    }
    if (this.attemptsSeen < 3) {
      throw new Error(`transient error on attempt ${this.attemptsSeen}`);
    }
  }

  protected override async onFinalFailure(
    job: Job<{ id: string }>,
    err: Error,
  ): Promise<void> {
    this.finalFailures++;
    await super.onFinalFailure(job, err);
  }
}

describe('BaseProcessor (real Redis + BullMQ)', () => {
  const ns = createTestNamespace();
  const queueName = `${ns.runId}-proc`;
  const prefix = `bull:${ns.runId}`;
  let queue: Queue;
  let events: QueueEvents;
  let processor: FlakyTestProcessor;
  let connection: ConnectionOptions;

  beforeAll(() => {
    const cfg = loadEnv();
    connection = createRedisOptions(cfg) as ConnectionOptions;
    queue = new Queue(queueName, { connection, prefix });
    events = new QueueEvents(queueName, { connection, prefix });
    processor = new FlakyTestProcessor();
    processor.startWorker(queueName, connection, { prefix });
  });

  afterAll(async () => {
    await processor.onModuleDestroy();
    await events.close();
    await queue.obliterate({ force: true });
    await queue.close();
  });

  it('retries a job failing twice and succeeds on the 3rd attempt', async () => {
    const job = await queue.add(
      'flaky-job',
      { id: 'retry-ok' },
      { attempts: 5, backoff: { type: 'fixed', delay: 50 } },
    );

    await job.waitUntilFinished(events, 10000);
    expect(processor.attemptsSeen).toBe(3);
    expect(processor.finalFailures).toBe(0);
  }, 15000);

  it('calls onFinalFailure when all attempts are exhausted', async () => {
    const job = await queue.add(
      'perm-fail',
      { id: 'always-fail' },
      { attempts: 2, backoff: { type: 'fixed', delay: 20 } },
    );

    await expect(job.waitUntilFinished(events, 10000)).rejects.toThrow();
    expect(processor.finalFailures).toBe(1);
  }, 15000);
});
