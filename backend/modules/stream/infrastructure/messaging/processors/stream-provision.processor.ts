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
import { ProvisionPathsUseCase } from '../../../application/use-cases/provision-paths.use-case.js';
import { RemovePathsUseCase } from '../../../application/use-cases/remove-paths.use-case.js';
import type { StreamProvisionJob } from '../contracts/stream-provision.job.js';

@Injectable()
export class StreamProvisionProcessor
  extends BaseProcessor<StreamProvisionJob>
  implements OnModuleInit
{
  constructor(
    private readonly provisionPaths: ProvisionPathsUseCase,
    private readonly removePaths: RemovePathsUseCase,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (!this.config) return;
    const connection = createRedisOptions(
      this.config,
    ) as unknown as ConnectionOptions;
    this.startWorker(QUEUE_NAMES.streamProvision, connection, {
      concurrency: 2,
    });
  }

  protected async handle(job: Job<StreamProvisionJob>): Promise<void> {
    if (job.data.action === 'remove') {
      await this.removePaths.execute({ cameraId: job.data.cameraId });
      return;
    }

    await this.provisionPaths.execute({
      cameraId: job.data.cameraId,
      record: job.data.record,
    });
  }
}
