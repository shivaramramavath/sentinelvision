import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import {
  QUEUE_NAMES,
  getQueueToken,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { CaseStatus } from '../../../cases/domain/enums/case.enums.js';
import {
  CASE_EVENTS,
  type CaseActivated,
  type CaseClosed,
  type CaseStatusChanged,
} from '../../../cases/domain/events/case.events.js';
import {
  REFERENCE_EVENTS,
  type ReferenceDeleted,
} from '../../../references/domain/events/reference.events.js';
import type { WatchlistSyncJob } from '../../infrastructure/messaging/contracts/watchlist-sync.job.js';
import { WatchlistService } from '../services/watchlist.service.js';

@Injectable()
export class WatchlistListener {
  constructor(
    @Inject(getQueueToken(QUEUE_NAMES.watchlist))
    private readonly watchlistQueue: Queue<WatchlistSyncJob>,
    private readonly watchlistService: WatchlistService,
  ) {}

  @OnEvent(CASE_EVENTS.Closed)
  async onCaseClosed(event: CaseClosed): Promise<void> {
    await this.enqueue({ action: 'delete_case', caseId: event.caseId });
    await this.watchlistService.refreshWatchlistCache();
  }

  @OnEvent(CASE_EVENTS.Activated)
  async onCaseActivated(event: CaseActivated): Promise<void> {
    await this.enqueue({
      action: 're_enroll_case',
      caseId: event.caseId,
      actorId: event.actorId,
    });
    await this.watchlistService.refreshWatchlistCache();
  }

  @OnEvent(CASE_EVENTS.StatusChanged)
  async onCaseStatusChanged(event: CaseStatusChanged): Promise<void> {
    if (event.to === CaseStatus.Closed) {
      await this.enqueue({ action: 'delete_case', caseId: event.caseId });
    } else if (
      event.from === CaseStatus.Closed &&
      event.to === CaseStatus.Active
    ) {
      await this.enqueue({
        action: 're_enroll_case',
        caseId: event.caseId,
        actorId: event.actorId,
      });
    } else {
      await this.enqueue({ action: 'refresh' });
    }
  }

  @OnEvent(REFERENCE_EVENTS.Deleted)
  async onReferenceDeleted(event: ReferenceDeleted): Promise<void> {
    await this.enqueue({
      action: 'delete_reference',
      referenceId: event.referenceId,
      caseId: event.caseId,
    });
  }

  @OnEvent(REFERENCE_EVENTS.Uploaded)
  async onReferenceUploaded(): Promise<void> {
    await this.enqueue({ action: 'refresh' });
  }

  private async enqueue(job: WatchlistSyncJob): Promise<void> {
    await this.watchlistQueue.add('sync', job, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
      removeOnFail: 200,
    });
  }
}
