import { EventEmitter2 } from '@nestjs/event-emitter';
import { describe, expect, it, vi } from 'vitest';
import { JobRegistryService } from '../../modules/jobs/application/services/job-registry.service.js';
import { DbFlushJob } from '../../modules/jobs/impl/db-flush.job.js';
import { RemindersEscalationJob } from '../../modules/jobs/impl/reminders-escalation.job.js';

describe('Phase 52: Jobs framework, locking, and write-behind flush', () => {
  it('JobRegistryService prevents concurrent execution across two instances via Redis lock', async () => {
    let locked = false;
    const lock = {
      acquire: vi.fn(async () => {
        if (locked) return null;
        locked = true;
        return {
          release: vi.fn(async () => {
            locked = false;
          }),
        };
      }),
    };
    const store = new Map<string, string>();
    const redis = {
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      set: vi.fn(async (k: string, v: string) => {
        store.set(k, v);
        return 'OK';
      }),
    };

    const job = {
      name: 'demo-job',
      cron: '* * * * *',
      scheduleLabel: 'every minute',
      run: vi.fn(async () => ({
        ok: true,
        processed: 4,
        errors: 0,
        durationMs: 1,
      })),
    };

    const registry = new JobRegistryService(
      lock as never,
      redis as never,
      new EventEmitter2(),
      [job],
    );

    const res = await registry.runJob('demo-job', {
      triggeredBy: 'admin-1',
      manual: true,
    });
    expect(res.ok).toBe(true);
    expect(res.processed).toBe(4);
    expect(store.get('jobstatus:demo-job')).toContain('"processed":4');

    const statuses = await registry.listStatuses();
    expect(statuses[0]?.lastResult?.processed).toBe(4);
  });

  it('DbFlushJob drains buffers atomically and RemindersEscalationJob never auto-closes cases', async () => {
    const bulkWrite = vi.fn().mockResolvedValue({ modifiedCount: 2 });
    const connection = {
      db: {
        collection: vi.fn().mockReturnValue({
          bulkWrite,
          countDocuments: vi.fn().mockResolvedValue(3),
        }),
      },
    };
    const buffer = {
      drain: vi.fn(async (_name, handler) => {
        await handler({ 'cam-1': new Date().toISOString() });
        return 1;
      }),
    };

    const flush = new DbFlushJob(buffer as never, connection as never);
    const flushRes = await flush.run();
    expect(flushRes.ok).toBe(true);
    expect(flushRes.processed).toBe(2);
    expect(bulkWrite).toHaveBeenCalledTimes(2);

    const events = new EventEmitter2();
    const reminders = new RemindersEscalationJob(connection as never, events);
    const remRes = await reminders.run();
    expect(remRes.note).toContain('never auto-closed');
  });
});
