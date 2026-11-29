import type { ConsentRecordEntity } from '../entities/consent-record.entity.js';
import type { ConsentState } from '../enums/consent.enums.js';

export interface IConsentPolicy {
  stateOf(record: ConsentRecordEntity | null, now?: Date): ConsentState;
  isAiEligible(record: ConsentRecordEntity | null, now?: Date): boolean;
  daysRemaining(
    record: ConsentRecordEntity | null,
    now?: Date,
  ): number | undefined;
}
