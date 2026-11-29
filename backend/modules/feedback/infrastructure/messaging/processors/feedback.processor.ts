import {
  Inject,
  Injectable,
  Optional,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConnectionOptions, Job } from 'bullmq';
import { APP_CONFIG } from '../../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../../libs/configuration/env.schema.js';
import { BaseProcessor } from '../../../../../libs/infrastructure/messaging/processors/base.processor.js';
import { QUEUE_NAMES } from '../../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { createRedisOptions } from '../../../../../libs/infrastructure/redis/redis.config.js';
import { ProcessHardNegativeUseCase } from '../../../application/use-cases/process-hard-negative.use-case.js';
import { ProcessPromotionUseCase } from '../../../application/use-cases/process-promotion.use-case.js';
import type { FeedbackJob } from '../contracts/feedback.job.js';

@Injectable()
export class FeedbackProcessor
  extends BaseProcessor<FeedbackJob>
  implements OnModuleInit
{
  constructor(
    private readonly hardNegative: ProcessHardNegativeUseCase,
    private readonly promotion: ProcessPromotionUseCase,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (!this.config || this.config.NODE_ENV === 'test') return;
    const connection = createRedisOptions(
      this.config,
    ) as unknown as ConnectionOptions;
    this.startWorker(QUEUE_NAMES.feedback, connection, { concurrency: 2 });
  }

  protected async handle(job: Job<FeedbackJob>): Promise<void> {
    if (job.data.type === 'hard_negative') {
      await this.hardNegative.execute(job.data);
      return;
    }
    if (job.data.type === 'promotion') {
      await this.promotion.execute(job.data);
    }
  }
}
