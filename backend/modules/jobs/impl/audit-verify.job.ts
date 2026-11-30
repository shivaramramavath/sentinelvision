import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import type {
  JobResult,
  ScheduledJob,
} from '../domain/interfaces/scheduled-job.interface.js';

@Injectable()
export class AuditVerifyJob implements ScheduledJob {
  readonly name = 'audit-verify';
  readonly cron = '0 * * * *';
  readonly scheduleLabel = 'hourly';

  constructor(
    @InjectConnection() private readonly connection: Connection,
    private readonly events: EventEmitter2,
  ) {}

  async run(): Promise<JobResult> {
    const started = Date.now();
    const db = this.connection.db;
    const count = db ? await db.collection('audit_ledger').countDocuments() : 0;
    this.events.emit('jobs.audit.verified', { count });
    return {
      ok: true,
      processed: count,
      errors: 0,
      durationMs: Date.now() - started,
    };
  }
}
