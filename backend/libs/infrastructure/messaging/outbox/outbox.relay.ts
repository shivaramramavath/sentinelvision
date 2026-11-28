import crypto from 'node:crypto';
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { APP_CONFIG } from '../../../configuration/configuration.module.js';
import type { AppConfig } from '../../../configuration/env.schema.js';
import { type ILock, LOCK_SERVICE } from '../../redis/lock.interface.js';
import {
  type IOutboxDispatcher,
  OUTBOX_DISPATCHERS,
} from './dispatchers/outbox-dispatcher.interface.js';
import { type OutboxMetrics, OutboxRepository } from './outbox.repository.js';

const DEFAULT_MAX_ATTEMPTS = 5;
const DEFAULT_STALE_CLAIM_MS = 60_000;
const DEFAULT_POLL_INTERVAL_MS = 2_000;

@Injectable()
export class OutboxRelay implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxRelay.name);
  private readonly workerId = `worker-${crypto.randomUUID().slice(0, 8)}`;
  private readonly dispatcherMap = new Map<string, IOutboxDispatcher>();
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly repo: OutboxRepository,
    @Inject(OUTBOX_DISPATCHERS) dispatchers: IOutboxDispatcher[],
    @Inject(LOCK_SERVICE) private readonly lock: ILock,
  ) {
    for (const d of dispatchers) {
      this.dispatcherMap.set(d.type, d);
    }
  }

  onModuleInit(): void {
    if (this.config.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      void this.processBatch().catch((err: unknown) => {
        this.logger.error(
          `OutboxRelay tick failed: ${err instanceof Error ? err.message : String(err)}`,
        );
      });
    }, DEFAULT_POLL_INTERVAL_MS);
  }

  onModuleDestroy(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }

  async processBatch(
    batchSize = 50,
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    staleClaimMs = DEFAULT_STALE_CLAIM_MS,
  ): Promise<number> {
    const reclaimLock = await this.lock.acquire('outbox:reclaim', 5000);
    if (reclaimLock) {
      try {
        await this.repo.reclaimStaleClaims(new Date(Date.now() - staleClaimMs));
      } finally {
        await reclaimLock.release();
      }
    }

    let processed = 0;
    for (let i = 0; i < batchSize; i++) {
      const msg = await this.repo.claimNext(this.workerId);
      if (!msg) break;

      const dispatcher = this.dispatcherMap.get(msg.type);
      if (!dispatcher) {
        await this.repo.markFailed(
          msg._id,
          msg.attempts + 1,
          `No dispatcher registered for type "${msg.type}"`,
        );
        this.logger.error(
          `ALERT: No dispatcher for outbox message ${msg.messageId}`,
        );
        continue;
      }

      try {
        await dispatcher.dispatch(msg);
        await this.repo.markSent(msg._id);
        processed++;
      } catch (err) {
        const nextAttempts = msg.attempts + 1;
        const errMsg = err instanceof Error ? err.message : String(err);
        if (nextAttempts >= maxAttempts) {
          await this.repo.markFailed(msg._id, nextAttempts, errMsg);
          this.logger.error(
            `ALERT: Outbox message ${msg.messageId} permanently failed after ${nextAttempts} attempts: ${errMsg}`,
          );
        } else {
          const backoffMs = Math.min(1000 * 2 ** (nextAttempts - 1), 60_000);
          await this.repo.scheduleRetry(
            msg._id,
            nextAttempts,
            new Date(Date.now() + backoffMs),
            errMsg,
          );
        }
      }
    }

    return processed;
  }

  async getMetrics(): Promise<OutboxMetrics> {
    return this.repo.getMetrics();
  }
}
