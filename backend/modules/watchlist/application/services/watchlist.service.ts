import { Inject, Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import type { Connection } from 'mongoose';
import {
  type IMlClient,
  ML_CLIENT,
} from '../../../../libs/infrastructure/ml/ml-client.interface.js';
import {
  QUEUE_NAMES,
  getQueueToken,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { TRACKING_STATUSES } from '../../../cases/domain/enums/case.enums.js';
import { REFERENCE_IMAGE_REPOSITORY } from '../../../references/references.tokens.js';
import type { IReferenceImageRepository } from '../../../references/domain/interfaces/reference-image-repository.interface.js';
import type { EnrollReferenceJob } from '../../../references/infrastructure/messaging/contracts/enroll-reference.job.js';
import {
  type WatchlistEntryDto,
  WatchlistListCacheService,
} from '../../infrastructure/cache/watchlist-list-cache.service.js';
import { WATCHLIST_CACHE_KEY } from '../../watchlist.tokens.js';

@Injectable()
export class WatchlistService {
  constructor(
    @InjectConnection() private readonly conn: Connection,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(ML_CLIENT) private readonly mlClient: IMlClient,
    @Inject(REFERENCE_IMAGE_REPOSITORY)
    private readonly refRepo: IReferenceImageRepository,
    @Inject(getQueueToken(QUEUE_NAMES.enroll))
    private readonly enrollQueue: Queue<EnrollReferenceJob>,
    private readonly listCache: WatchlistListCacheService,
  ) {}

  async refreshWatchlistCache(): Promise<WatchlistEntryDto[]> {
    const activeCases = await this.conn
      .collection('cases')
      .find({
        deletedAt: null,
        status: { $in: [...TRACKING_STATUSES] },
      })
      .project<{
        _id: unknown;
        caseNumber: string;
        personName: string;
        status: string;
        priority: string;
      }>({ caseNumber: 1, personName: 1, status: 1, priority: 1 })
      .toArray();

    const entries: WatchlistEntryDto[] = [];
    for (const c of activeCases) {
      const caseId = String(c._id);
      const enrolledReferenceCount =
        await this.refRepo.countAcceptedByCaseId(caseId);
      entries.push({
        caseId,
        caseNumber: c.caseNumber,
        personName: c.personName,
        status: c.status,
        priority: c.priority,
        enrolledReferenceCount,
      });
    }

    await Promise.all([
      this.redis.set(WATCHLIST_CACHE_KEY, JSON.stringify(entries), 'EX', 120),
      this.listCache.invalidateAll(),
    ]);

    return entries;
  }

  async getWatchlist(): Promise<WatchlistEntryDto[]> {
    return this.listCache.getOrLoad({ active: true }, () =>
      this.refreshWatchlistCache(),
    );
  }

  async cleanupCaseVectors(caseId: string): Promise<void> {
    await this.mlClient.deleteByCase(caseId);
    await this.refreshWatchlistCache();
  }

  async cleanupReferenceVectors(referenceId: string): Promise<void> {
    await this.mlClient.deleteByReference(referenceId);
    await this.refreshWatchlistCache();
  }

  async reEnrollCaseReferences(caseId: string, actorId: string): Promise<void> {
    const refs = await this.refRepo.findByCaseId(caseId);
    for (const ref of refs) {
      await this.enrollQueue.add(
        'enroll',
        { caseId, referenceId: ref.id, actorId },
        {
          attempts: 3,
          backoff: { type: 'exponential', delay: 2000 },
          removeOnComplete: 100,
          removeOnFail: 200,
        },
      );
    }
    await this.refreshWatchlistCache();
  }
}
