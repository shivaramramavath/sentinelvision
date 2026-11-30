import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type {
  JobResult,
  ScheduledJob,
} from '../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class DeviceExpiryJob implements ScheduledJob {
  readonly name = 'device-expiry';
  readonly cron = '0 * * * *';
  readonly scheduleLabel = 'hourly';

  constructor(@InjectConnection() private readonly connection: Connection) {}

  async run(): Promise<JobResult> {
    const started = Date.now();
    const db = this.connection.db;
    if (!db) {
      return {
        ok: true,
        processed: 0,
        errors: 0,
        durationMs: Date.now() - started,
      };
    }
    const cutoff = new Date(Date.now() - 24 * 3600_000);
    const res = await db
      .collection('camera_devices')
      .updateMany(
        { status: 'pending', createdAt: { $lt: cutoff }, deletedAt: null },
        { $set: { status: 'expired' } },
      );
    return {
      ok: true,
      processed: res.modifiedCount,
      errors: 0,
      durationMs: Date.now() - started,
    };
  }
}
