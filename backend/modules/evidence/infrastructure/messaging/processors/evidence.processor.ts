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
import { StoreEvidenceUseCase } from '../../../application/use-cases/store-evidence.use-case.js';
import type { EvidenceStoreJob } from '../contracts/evidence-store.job.js';

@Injectable()
export class EvidenceProcessor
  extends BaseProcessor<EvidenceStoreJob>
  implements OnModuleInit
{
  constructor(
    private readonly storeEvidence: StoreEvidenceUseCase,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (!this.config || this.config.NODE_ENV === 'test') return;
    const connection = createRedisOptions(
      this.config,
    ) as unknown as ConnectionOptions;
    this.startWorker(QUEUE_NAMES.evidence, connection, { concurrency: 4 });
  }

  protected async handle(job: Job<EvidenceStoreJob>): Promise<void> {
    await this.storeEvidence.execute(job.data);
  }
}
