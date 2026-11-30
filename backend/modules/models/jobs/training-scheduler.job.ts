import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import { BaseScheduledJob } from '../../../libs/infrastructure/messaging/cron/base-scheduled.job.js';
import {
  LOCK_SERVICE,
  type ILock,
} from '../../../libs/infrastructure/redis/lock.interface.js';
import {
  TrainingRun,
  type TrainingRunDocument,
} from '../infrastructure/schemas/training-run.schema.js';

const WEEKLY_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class TrainingSchedulerJob extends BaseScheduledJob {
  constructor(
    @Inject(LOCK_SERVICE) lock: ILock,
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(TrainingRun.name)
    private readonly runModel: Model<TrainingRunDocument>,
    private readonly events: EventEmitter2,
  ) {
    super(
      TrainingSchedulerJob.name,
      lock,
      'lock:jobs:training-scheduler',
      WEEKLY_MS,
      60_000,
    );
  }

  protected async run(): Promise<void> {
    await this.evaluateAndRecord('fusion', 50);
  }

  async evaluateAndRecord(
    type: 'fusion' | 'reid',
    minLabels: number,
  ): Promise<{ status: 'skipped' | 'pending_approval'; reason: string }> {
    const db = this.connection.db;
    const goldCount = db
      ? await db.collection('calibration_labels').countDocuments({
          source: { $in: ['human_confirmed', 'human_rejected', 'spot_check'] },
          deletedAt: null,
        })
      : 0;

    if (goldCount < minLabels) {
      const reason = `Skipped: not enough labels (${goldCount} < ${minLabels})`;
      await this.runModel.create({ type, status: 'skipped', reason });
      return { status: 'skipped', reason };
    }

    const reason = 'Pending approval: scheduled retraining candidate ready';
    const created = await this.runModel.create({
      type,
      status: 'pending_approval',
      reason,
    });
    this.events.emit('training.run.pending_approval', {
      id: String(created._id),
      type,
    });
    return { status: 'pending_approval', reason };
  }
}
