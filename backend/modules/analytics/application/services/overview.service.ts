import { Inject, Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Redis } from 'ioredis';
import type { Connection } from 'mongoose';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type {
  IOverviewProvider,
  OverviewDto,
} from '../../domain/interfaces/overview-provider.interface.js';
import { ANALYTICS_CACHE_KEYS } from '../../infrastructure/cache/analytics-cache.keys.js';

const OVERVIEW_TTL_SEC = 15;

@Injectable()
export class OverviewService implements IOverviewProvider {
  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  async overview(): Promise<OverviewDto> {
    const cached = await this.redis
      .get(ANALYTICS_CACHE_KEYS.overviewKey)
      .catch(() => null);
    if (cached) {
      try {
        return JSON.parse(cached) as OverviewDto;
      } catch {
        // Recompute on parse error
      }
    }

    const db = this.connection.db;
    if (!db) {
      return {
        openCases: 0,
        criticalCases: 0,
        pendingReviews: 0,
        onlineCameras: 0,
        totalCameras: 0,
        pendingDevices: 0,
        alertsToday: 0,
        failedEvidence: 0,
      };
    }

    const startOfToday = new Date();
    startOfToday.setUTCHours(0, 0, 0, 0);

    const [
      openCases,
      criticalCases,
      pendingReviews,
      onlineCameras,
      totalCameras,
      pendingDevices,
      alertsToday,
      failedEvidence,
    ] = await Promise.all([
      db
        .collection('cases')
        .countDocuments({ status: 'active', deletedAt: null }),
      db.collection('cases').countDocuments({
        status: 'active',
        priority: 'critical',
        deletedAt: null,
      }),
      db
        .collection('sightings')
        .countDocuments({ status: 'unverified', deletedAt: null }),
      db
        .collection('cameras')
        .countDocuments({ status: 'online', deletedAt: null }),
      db.collection('cameras').countDocuments({ deletedAt: null }),
      db
        .collection('camera_devices')
        .countDocuments({ status: 'pending', deletedAt: null }),
      db.collection('notifications').countDocuments({
        createdAt: { $gte: startOfToday },
        deletedAt: null,
      }),
      db
        .collection('candidates')
        .countDocuments({ evidenceStatus: 'failed', deletedAt: null }),
    ]);

    const dto: OverviewDto = {
      openCases,
      criticalCases,
      pendingReviews,
      onlineCameras,
      totalCameras,
      pendingDevices,
      alertsToday,
      failedEvidence,
    };

    await this.redis
      .set(
        ANALYTICS_CACHE_KEYS.overviewKey,
        JSON.stringify(dto),
        'EX',
        OVERVIEW_TTL_SEC,
      )
      .catch(() => undefined);

    return dto;
  }
}
