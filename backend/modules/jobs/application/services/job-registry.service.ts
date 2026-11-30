import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import {
  LOCK_SERVICE,
  type ILock,
} from '../../../../libs/infrastructure/redis/lock.interface.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type {
  JobContext,
  JobResult,
  JobStatusDto,
  ScheduledJob,
} from '../../domain/interfaces/scheduled-job.interface.js';
import { JOBS_CACHE_KEYS } from '../../infrastructure/cache/jobs-cache.keys.js';
import { SCHEDULED_JOBS } from '../../jobs.tokens.js';

@Injectable()
export class JobRegistryService {
  private readonly logger = new Logger(JobRegistryService.name);
  private readonly jobs = new Map<string, ScheduledJob>();

  constructor(
    @Inject(LOCK_SERVICE) private readonly lock: ILock,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly events: EventEmitter2,
    @Optional() @Inject(SCHEDULED_JOBS) initialJobs: ScheduledJob[] = [],
  ) {
    for (const job of initialJobs) {
      this.register(job);
    }
  }

  register(job: ScheduledJob): void {
    this.jobs.set(job.name, job);
  }

  async listStatuses(): Promise<JobStatusDto[]> {
    const out: JobStatusDto[] = [];
    for (const job of this.jobs.values()) {
      const raw = await this.redis
        .get(JOBS_CACHE_KEYS.statusKey(job.name))
        .catch(() => null);
      let parsed: { lastRunAt?: string; lastResult?: JobResult } = {};
      if (raw) {
        try {
          parsed = JSON.parse(raw) as {
            lastRunAt?: string;
            lastResult?: JobResult;
          };
        } catch {
          parsed = {};
        }
      }
      out.push({
        name: job.name,
        cron: job.cron,
        scheduleLabel: job.scheduleLabel,
        lastRunAt: parsed.lastRunAt,
        lastResult: parsed.lastResult,
      });
    }
    return out;
  }

  async runJob(name: string, ctx: JobContext = {}): Promise<JobResult> {
    const job = this.jobs.get(name);
    if (!job) {
      throw new NotFoundException(`Scheduled job "${name}" not found`);
    }

    const handle = await this.lock.acquire(`lock:job:${name}`, 60_000);
    if (!handle) {
      throw new ConflictException(`Job "${name}" is already running`);
    }

    const started = Date.now();
    let result: JobResult;
    try {
      result = await job.run(ctx);
      result = { ...result, durationMs: Date.now() - started };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Job ${name} failed: ${msg}`);
      result = {
        ok: false,
        processed: 0,
        errors: 1,
        durationMs: Date.now() - started,
        note: msg,
      };
    } finally {
      await handle.release().catch(() => undefined);
    }

    const statusPayload = {
      lastRunAt: new Date().toISOString(),
      lastResult: result,
    };
    await this.redis
      .set(JOBS_CACHE_KEYS.statusKey(name), JSON.stringify(statusPayload))
      .catch(() => undefined);

    this.events.emit('jobs.executed', {
      name,
      result,
      triggeredBy: ctx.triggeredBy,
      manual: Boolean(ctx.manual),
    });
    return result;
  }
}
