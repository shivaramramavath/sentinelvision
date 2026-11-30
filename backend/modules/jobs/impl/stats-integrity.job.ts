import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type {
  JobResult,
  ScheduledJob,
} from '../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class StatsIntegrityJob implements ScheduledJob {
  readonly name = 'stats-integrity';
  readonly cron = '0 3 * * *';
  readonly scheduleLabel = 'daily';

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async run(): Promise<JobResult> {
    const started = Date.now();
    const db = this.connection.db;
    const cameras = db
      ? await db.collection('cameras').countDocuments({ deletedAt: null })
      : 0;
    return {
      ok: true,
      processed: cameras,
      errors: 0,
      durationMs: Date.now() - started,
    };
  }
}
