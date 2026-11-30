import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type {
  JobResult,
  ScheduledJob,
} from '../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class RemindersEscalationJob implements ScheduledJob {
  readonly name = 'reminders-escalation';
  readonly cron = '*/10 * * * *';
  readonly scheduleLabel = 'every 10 minutes';

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {}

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

    const reminderCutoff = new Date(Date.now() - 10 * 60_000);
    const needsHuman = await db.collection('sightings').countDocuments({
      status: 'unverified',
      createdAt: { $lt: reminderCutoff },
      deletedAt: null,
    });

    const staleCaseCutoff = new Date(Date.now() - 30 * 86_400_000);
    const longOpenCases = await db.collection('cases').countDocuments({
      status: 'active',
      createdAt: { $lt: staleCaseCutoff },
      deletedAt: null,
    });

    // Long-open cases only send a reminder; never auto-closed
    if (needsHuman > 0) {
      this.events.emit('jobs.needs_human.reminder', { count: needsHuman });
    }
    if (longOpenCases > 0) {
      this.events.emit('jobs.case.stale_reminder', { count: longOpenCases });
    }

    return {
      ok: true,
      processed: needsHuman + longOpenCases,
      errors: 0,
      durationMs: Date.now() - started,
      note: 'Reminders emitted; long-open cases never auto-closed',
    };
  }
}
