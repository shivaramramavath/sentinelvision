import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { WriteBehindBuffer } from '../../../libs/infrastructure/messaging/write-behind.buffer.js';
import type {
  JobResult,
  ScheduledJob,
} from '../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class DbFlushJob implements ScheduledJob {
  readonly name = 'db-flush';
  readonly cron = '*/1 * * * *';
  readonly scheduleLabel = 'every minute';

  constructor(
    private readonly buffer: WriteBehindBuffer,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async run(): Promise<JobResult> {
    const started = Date.now();
    let processed = 0;

    processed += await this.buffer.drain(
      'camera_heartbeats',
      async (entries) => {
        const db = this.connection.db;
        if (!db) return;
        const ops = Object.entries(entries).map(([cameraId, tsIso]) => ({
          updateOne: {
            filter: { _id: cameraId as never },
            update: { $max: { lastHeartbeatAt: new Date(tsIso) } },
          },
        }));
        if (ops.length > 0) {
          await db.collection('cameras').bulkWrite(ops, { ordered: false });
        }
      },
    );

    processed += await this.buffer.drain('camera_counters', async (entries) => {
      const db = this.connection.db;
      if (!db) return;
      const ops = Object.entries(entries).map(([cameraId, countStr]) => ({
        updateOne: {
          filter: { _id: cameraId as never },
          update: { $inc: { frameCount: Number(countStr) || 0 } },
        },
      }));
      if (ops.length > 0) {
        await db.collection('cameras').bulkWrite(ops, { ordered: false });
      }
    });

    return {
      ok: true,
      processed,
      errors: 0,
      durationMs: Date.now() - started,
    };
  }
}
