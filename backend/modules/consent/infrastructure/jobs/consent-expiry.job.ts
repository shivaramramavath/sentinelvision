import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { BaseScheduledJob } from '../../../../libs/infrastructure/messaging/cron/base-scheduled.job.js';
import {
  type ILock,
  LOCK_SERVICE,
} from '../../../../libs/infrastructure/redis/lock.interface.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import {
  CONSENT_POLICY,
  CONSENT_RECORD_REPOSITORY,
} from '../../consent.tokens.js';
import { CONSENT_EXPIRING_WARNING_DAYS } from '../../domain/enums/consent.enums.js';
import {
  CONSENT_EVENTS,
  ConsentExpiring,
  ConsentRevoked,
} from '../../domain/events/consent.events.js';
import type { IConsentPolicy } from '../../domain/interfaces/consent-policy.interface.js';
import type { IConsentRecordRepository } from '../../domain/interfaces/consent-record-repository.interface.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

@Injectable()
export class ConsentExpiryJob extends BaseScheduledJob {
  constructor(
    @Inject(LOCK_SERVICE) lock: ILock,
    @Inject(CONSENT_RECORD_REPOSITORY)
    private readonly repo: IConsentRecordRepository,
    @Inject(CONSENT_POLICY) private readonly policy: IConsentPolicy,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly events: EventEmitter2,
  ) {
    super(ConsentExpiryJob.name, lock, 'lock:consent-expiry', 60_000, 50_000);
  }

  protected async run(): Promise<void> {
    const now = new Date();
    const until = new Date(
      now.getTime() + CONSENT_EXPIRING_WARNING_DAYS * MS_PER_DAY,
    );

    const expiring = await this.repo.findExpiringSoon(now, until);
    for (const rec of expiring) {
      const warnKey = `consent:warned:${rec.id}`;
      const already = await this.redis.get(warnKey);
      if (!already) {
        await this.redis.set(warnKey, '1', 'EX', 86_400);
        const days = this.policy.daysRemaining(rec, now) ?? 0;
        this.events.emit(
          CONSENT_EVENTS.Expiring,
          new ConsentExpiring(rec.id, rec.cameraId, rec.validTo, days),
        );
      }
    }

    // Also check any recently expired records (validTo in past 24h) to ensure AI path disabled
    const yesterday = new Date(now.getTime() - MS_PER_DAY);
    const expired = await this.repo.findExpiringSoon(yesterday, now);
    for (const rec of expired) {
      if (rec.validTo.getTime() < now.getTime()) {
        const expKey = `consent:expired-enforced:${rec.id}`;
        const enforced = await this.redis.get(expKey);
        if (!enforced) {
          await this.redis.set(expKey, '1', 'EX', 86_400);
          this.events.emit(
            CONSENT_EVENTS.Revoked,
            new ConsentRevoked(
              rec.id,
              rec.cameraId,
              'system',
              'Consent expired',
            ),
          );
        }
      }
    }
  }
}
