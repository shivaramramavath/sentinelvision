import { Inject, Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import { BaseScheduledJob } from '../../../libs/infrastructure/messaging/cron/base-scheduled.job.js';
import {
  LOCK_SERVICE,
  type ILock,
} from '../../../libs/infrastructure/redis/lock.interface.js';
import {
  ModelMetricDaily,
  type ModelMetricDailyDocument,
} from '../infrastructure/schemas/model-metric-daily.schema.js';

const DAILY_MS = 24 * 60 * 60 * 1000;

@Injectable()
export class ModelMetricsJob extends BaseScheduledJob {
  constructor(
    @Inject(LOCK_SERVICE) lock: ILock,
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(ModelMetricDaily.name)
    private readonly metricModel: Model<ModelMetricDailyDocument>,
  ) {
    super(
      ModelMetricsJob.name,
      lock,
      'lock:jobs:model-metrics-daily',
      DAILY_MS,
      60_000,
    );
  }

  protected async run(): Promise<void> {
    await this.aggregateForDate(new Date());
  }

  async aggregateForDate(target: Date): Promise<number> {
    const dateStr = target.toISOString().slice(0, 10);
    const start = new Date(`${dateStr}T00:00:00.000Z`);
    const end = new Date(start.getTime() + DAILY_MS);

    const db = this.connection.db;
    if (!db) return 0;

    const rows = await db
      .collection('candidates')
      .aggregate<{
        _id: { modelVersion: string; cameraId?: string };
        candidates: number;
        confirmed: number;
        rejected: number;
        bands: string[];
      }>([
        {
          $match: {
            createdAt: { $gte: start, $lt: end },
            deletedAt: null,
          },
        },
        {
          $group: {
            _id: {
              modelVersion: { $ifNull: ['$modelVersion', 'fusion@1'] },
              cameraId: '$cameraId',
            },
            candidates: { $sum: 1 },
            confirmed: {
              $sum: { $cond: [{ $eq: ['$status', 'confirmed'] }, 1, 0] },
            },
            rejected: {
              $sum: { $cond: [{ $eq: ['$status', 'rejected'] }, 1, 0] },
            },
            bands: { $push: '$band' },
          },
        },
      ])
      .toArray();

    for (const row of rows) {
      const bandMix: Record<string, number> = {};
      for (const b of row.bands) {
        if (b) bandMix[b] = (bandMix[b] ?? 0) + 1;
      }
      const reviewed = row.confirmed + row.rejected;
      const hardNegativeRate =
        reviewed > 0 ? Number((row.rejected / reviewed).toFixed(4)) : 0;

      await this.metricModel
        .findOneAndUpdate(
          {
            date: dateStr,
            modelVersion: row._id.modelVersion,
            cameraId: row._id.cameraId ?? null,
          },
          {
            $set: {
              candidates: row.candidates,
              bandMix,
              confirmed: row.confirmed,
              rejected: row.rejected,
              hardNegativeRate,
            },
          },
          { upsert: true },
        )
        .exec();
    }

    return rows.length;
  }
}
