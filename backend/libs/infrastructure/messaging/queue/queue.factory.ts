import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
} from '@nestjs/common';
import { type ConnectionOptions, type DefaultJobOptions, Queue } from 'bullmq';
import { APP_CONFIG } from '../../../configuration/configuration.module.js';
import type { AppConfig } from '../../../configuration/env.schema.js';
import { createRedisOptions } from '../../redis/redis.config.js';
import type { QueueName } from './queue-names.js';

export const DEFAULT_QUEUE_JOB_OPTIONS: DefaultJobOptions = {
  attempts: 5,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: { count: 1000 },
  removeOnFail: { count: 5000 },
};

@Injectable()
export class QueueFactory implements OnModuleDestroy {
  private readonly logger = new Logger(QueueFactory.name);
  private readonly queues = new Map<string, Queue>();

  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  create(name: QueueName | string, prefix = 'bull'): Queue {
    const cacheKey = `${prefix}:${name}`;
    const existing = this.queues.get(cacheKey);
    if (existing) return existing;

    const queue = new Queue(name, {
      connection: createRedisOptions(this.config) as ConnectionOptions,
      prefix,
      defaultJobOptions: DEFAULT_QUEUE_JOB_OPTIONS,
    });
    this.queues.set(cacheKey, queue);
    return queue;
  }

  async onModuleDestroy(): Promise<void> {
    for (const queue of this.queues.values()) {
      await queue.close();
    }
    if (this.queues.size > 0) {
      this.logger.log(`Closed ${this.queues.size} BullMQ queue(s)`);
    }
    this.queues.clear();
  }
}
