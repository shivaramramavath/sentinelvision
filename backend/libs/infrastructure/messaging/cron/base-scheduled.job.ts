import {
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { ILock } from '../../redis/lock.interface.js';

export abstract class BaseScheduledJob
  implements OnModuleInit, OnModuleDestroy
{
  protected readonly logger: Logger;
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  protected constructor(
    context: string,
    private readonly lock: ILock,
    private readonly lockName: string,
    private readonly intervalMs: number,
    private readonly lockTtlMs: number = Math.max(5_000, intervalMs - 1_000),
  ) {
    this.logger = new Logger(context);
  }

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.tick();
    }, this.intervalMs);
    this.timer.unref?.();
    this.logger.log(
      `Scheduled ${this.lockName} every ${this.intervalMs}ms (lock TTL ${this.lockTtlMs}ms)`,
    );
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async tick(): Promise<boolean> {
    if (this.running) return false;
    const handle = await this.lock.acquire(this.lockName, this.lockTtlMs);
    if (!handle) {
      return false;
    }

    this.running = true;
    const started = Date.now();
    try {
      await this.run();
      this.logger.debug(
        `Completed ${this.lockName} in ${Date.now() - started}ms`,
      );
      return true;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Failed ${this.lockName}: ${msg}`);
      return false;
    } finally {
      this.running = false;
      await handle.release().catch(() => undefined);
    }
  }

  protected abstract run(): Promise<void>;
}
