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
import { ComputeJourneyUseCase } from '../../../application/use-cases/compute-journey.use-case.js';
import type { JourneyJob } from '../contracts/journey.job.js';

@Injectable()
export class JourneyProcessor
  extends BaseProcessor<JourneyJob>
  implements OnModuleInit
{
  constructor(
    private readonly computeJourney: ComputeJourneyUseCase,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (!this.config || this.config.NODE_ENV === 'test') return;
    const connection = createRedisOptions(
      this.config,
    ) as unknown as ConnectionOptions;
    this.startWorker(QUEUE_NAMES.journey, connection, { concurrency: 2 });
  }

  protected async handle(job: Job<JourneyJob>): Promise<void> {
    await this.computeJourney.execute(job.data.caseId);
  }
}
