import { Injectable } from '@nestjs/common';
import type { ConsentRecordEntity } from '../entities/consent-record.entity.js';
import {
  CONSENT_EXPIRING_WARNING_DAYS,
  type ConsentState,
} from '../enums/consent.enums.js';
import type { IConsentPolicy } from '../interfaces/consent-policy.interface.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

@Injectable()
export class DefaultConsentPolicy implements IConsentPolicy {
  stateOf(
    record: ConsentRecordEntity | null,
    now: Date = new Date(),
  ): ConsentState {
    if (!record) return 'missing';
    if (record.revokedAt) return 'revoked';

    const from = toDate(record.validFrom).getTime();
    const to = toDate(record.validTo).getTime();
    const nowMs = now.getTime();

    if (nowMs < from || nowMs > to) return 'expired';

    const remainingDays = (to - nowMs) / MS_PER_DAY;
    if (remainingDays <= CONSENT_EXPIRING_WARNING_DAYS) {
      return 'expiring';
    }

    return 'valid';
  }

  isAiEligible(
    record: ConsentRecordEntity | null,
    now: Date = new Date(),
  ): boolean {
    if (!record) return false;
    if (record.revokedAt) return false;
    if (!record.signageConfirmed) return false;

    const from = toDate(record.validFrom).getTime();
    const to = toDate(record.validTo).getTime();
    const nowMs = now.getTime();

    return from <= nowMs && nowMs <= to;
  }

  daysRemaining(
    record: ConsentRecordEntity | null,
    now: Date = new Date(),
  ): number | undefined {
    if (!record || record.revokedAt) return undefined;
    const to = toDate(record.validTo).getTime();
    const diffMs = to - now.getTime();
    if (diffMs < 0) return 0;
    return Math.ceil(diffMs / MS_PER_DAY);
  }
}
