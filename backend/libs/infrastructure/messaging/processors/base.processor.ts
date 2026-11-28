import { Logger, type OnModuleDestroy } from '@nestjs/common';
import {
  type ConnectionOptions,
  type Job,
  Worker,
  type WorkerOptions,
} from 'bullmq';

export abstract class BaseProcessor<T = unknown> implements OnModuleDestroy {
  protected readonly logger = new Logger(this.constructor.name);
  private worker?: Worker<T>;

  protected abstract handle(job: Job<T>): Promise<void>;

  protected async onFinalFailure(job: Job<T>, err: Error): Promise<void> {
    this.logger.error(
      `Job ${job.id} (${job.name}) permanently failed after ${job.attemptsMade + 1} attempts: ${err.message}`,
    );
  }

  startWorker(
    queueName: string,
    connection: ConnectionOptions,
    opts: Omit<WorkerOptions, 'connection'> = {},
  ): Worker<T> {
    this.worker = new Worker<T>(queueName, async (job) => this.process(job), {
      ...opts,
      connection,
    });
    return this.worker;
  }

  async process(job: Job<T>): Promise<void> {
    const start = Date.now();
    this.logger.debug(
      `Job ${job.id} (${job.name}) started [attempt=${job.attemptsMade + 1}]`,
    );
    try {
      await this.handle(job);
      this.logger.debug(
        `Job ${job.id} (${job.name}) completed in ${Date.now() - start}ms`,
      );
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      const maxAttempts = job.opts.attempts ?? 1;
      if (job.attemptsMade + 1 >= maxAttempts) {
        await this.onFinalFailure(job, error);
      }
      throw error;
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.worker) {
      await this.worker.close();
    }
  }
}
