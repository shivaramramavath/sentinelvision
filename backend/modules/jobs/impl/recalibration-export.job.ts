import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type {
  JobResult,
  ScheduledJob,
} from '../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class RecalibrationExportJob implements ScheduledJob {
  readonly name = 'recalibration-export';
  readonly cron = '0 4 * * 0';
  readonly scheduleLabel = 'weekly';

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {}

  async run(): Promise<JobResult> {
    const started = Date.now();
    const db = this.connection.db;
    const goldLabels = db
      ? await db.collection('calibration_labels').countDocuments({
          source: { $in: ['human_confirmed', 'human_rejected', 'spot_check'] },
          deletedAt: null,
        })
      : 0;

    if (db && goldLabels > 0) {
      await db.collection('retraining_tasks').insertOne({
        reason: `Weekly recalibration export (${goldLabels} gold labels)`,
        status: 'pending_admin_approval',
        autoRetrain: false,
        createdAt: new Date(),
      });
      this.events.emit('jobs.recalibration.exported', { goldLabels });
    }

    return {
      ok: true,
      processed: goldLabels,
      errors: 0,
      durationMs: Date.now() - started,
      note: 'Pending fusion artifact task created; admin approval required',
    };
  }
}
