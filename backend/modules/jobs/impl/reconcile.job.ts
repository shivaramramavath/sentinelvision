import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type {
  JobResult,
  ScheduledJob,
} from '../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class ReconcileJob implements ScheduledJob {
  readonly name = 'reconcile';
  readonly cron = '0 2 * * *';
  readonly scheduleLabel = 'daily';

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {}

  async run(): Promise<JobResult> {
    const started = Date.now();
    const db = this.connection.db;
    const refs = db
      ? await db
          .collection('reference_images')
          .find({ deletedAt: null })
          .project({ _id: 1, vectorId: 1 })
          .toArray()
      : [];

    let missingVectors = 0;
    for (const r of refs) {
      if (!r.vectorId) {
        missingVectors += 1;
        this.events.emit('jobs.reconcile.enqueue_missing', {
          referenceId: String(r._id),
        });
      }
    }

    return {
      ok: true,
      processed: refs.length,
      errors: 0,
      durationMs: Date.now() - started,
      note: `Checked ${refs.length} references; enqueued ${missingVectors} missing vectors`,
    };
  }
}
