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
import { SyncWatchlistUseCase } from '../../../application/use-cases/sync-watchlist.use-case.js';
import type { WatchlistSyncJob } from '../contracts/watchlist-sync.job.js';

@Injectable()
export class WatchlistSyncProcessor
  extends BaseProcessor<WatchlistSyncJob>
  implements OnModuleInit
{
  constructor(
    private readonly syncWatchlist: SyncWatchlistUseCase,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (!this.config) return;
    const connection = createRedisOptions(
      this.config,
    ) as unknown as ConnectionOptions;
    this.startWorker(QUEUE_NAMES.watchlist, connection, { concurrency: 2 });
  }

  protected async handle(job: Job<WatchlistSyncJob>): Promise<void> {
    await this.syncWatchlist.execute(job.data);
  }
}
