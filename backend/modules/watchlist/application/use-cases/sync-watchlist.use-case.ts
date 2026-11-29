import { Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { WatchlistSyncJob } from '../../infrastructure/messaging/contracts/watchlist-sync.job.js';
import { WatchlistService } from '../services/watchlist.service.js';

@Injectable()
export class SyncWatchlistUseCase extends BaseUseCase<WatchlistSyncJob, void> {
  protected readonly useCaseName = SyncWatchlistUseCase.name;

  constructor(private readonly watchlistService: WatchlistService) {
    super();
  }

  protected async run(job: WatchlistSyncJob): Promise<void> {
    switch (job.action) {
      case 'delete_case':
        if (job.caseId) {
          await this.watchlistService.cleanupCaseVectors(job.caseId);
        }
        break;
      case 'delete_reference':
        if (job.referenceId) {
          await this.watchlistService.cleanupReferenceVectors(job.referenceId);
        }
        break;
      case 're_enroll_case':
        if (job.caseId) {
          await this.watchlistService.reEnrollCaseReferences(
            job.caseId,
            job.actorId ?? 'system',
          );
        }
        break;
      case 'refresh':
        await this.watchlistService.refreshWatchlistCache();
        break;
    }
  }
}
