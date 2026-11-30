export interface JobContext {
  triggeredBy?: string;
  manual?: boolean;
}

export interface JobResult {
  ok: boolean;
  processed: number;
  errors: number;
  durationMs: number;
  note?: string;
}

export interface ScheduledJob {
  readonly name: string;
  readonly cron: string;
  readonly scheduleLabel: string;
  run(ctx?: JobContext): Promise<JobResult>;
}

export interface JobStatusDto {
  name: string;
  cron: string;
  scheduleLabel: string;
  lastRunAt?: string;
  lastResult?: JobResult;
  nextRunAt?: string;
}
