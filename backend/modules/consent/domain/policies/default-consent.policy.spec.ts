import { describe, expect, it } from 'vitest';
import { ConsentRecordEntity } from '../entities/consent-record.entity.js';
import { CONSENT_PURPOSE_MISSING_PERSON } from '../enums/consent.enums.js';
import { DefaultConsentPolicy } from './default-consent.policy.js';

function makeRecord(
  overrides: Partial<Parameters<typeof ConsentRecordEntity.create>[0]> = {},
): ConsentRecordEntity {
  const now = new Date('2026-06-01T00:00:00Z');
  return ConsentRecordEntity.create({
    id: 'con_1',
    cameraId: 'cam_1',
    authorisationRef: 'AUTH-2026-01',
    owner: 'Site Security',
    purpose: CONSENT_PURPOSE_MISSING_PERSON,
    legalBasis: 'Public safety statutory mandate',
    validFrom: new Date('2026-01-01T00:00:00Z'),
    validTo: new Date('2026-12-31T23:59:59Z'),
    signageConfirmed: true,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    ...overrides,
  });
}

describe('DefaultConsentPolicy', () => {
  const policy = new DefaultConsentPolicy();
  const midYear = new Date('2026-06-01T00:00:00Z');

  it('returns missing and ineligible when record is null', () => {
    expect(policy.stateOf(null, midYear)).toBe('missing');
    expect(policy.isAiEligible(null, midYear)).toBe(false);
  });

  it('returns valid and eligible when within window, not revoked, and signage confirmed', () => {
    const rec = makeRecord();
    expect(policy.stateOf(rec, midYear)).toBe('valid');
    expect(policy.isAiEligible(rec, midYear)).toBe(true);
  });

  it('is ineligible when signageConfirmed is false', () => {
    const rec = makeRecord({ signageConfirmed: false });
    expect(policy.isAiEligible(rec, midYear)).toBe(false);
  });

  it('returns expiring within 14 days of validTo while still eligible', () => {
    const rec = makeRecord({
      validTo: new Date('2026-06-10T00:00:00Z'),
    });
    expect(policy.stateOf(rec, midYear)).toBe('expiring');
    expect(policy.isAiEligible(rec, midYear)).toBe(true);
    expect(policy.daysRemaining(rec, midYear)).toBe(9);
  });

  it('returns expired and ineligible before validFrom or after validTo', () => {
    const rec = makeRecord();
    expect(policy.stateOf(rec, new Date('2025-12-31T00:00:00Z'))).toBe(
      'expired',
    );
    expect(policy.isAiEligible(rec, new Date('2025-12-31T00:00:00Z'))).toBe(
      false,
    );
    expect(policy.stateOf(rec, new Date('2027-01-01T00:00:00Z'))).toBe(
      'expired',
    );
    expect(policy.isAiEligible(rec, new Date('2027-01-01T00:00:00Z'))).toBe(
      false,
    );
  });

  it('returns revoked and ineligible when revokedAt is set', () => {
    const rec = makeRecord({
      revokedAt: new Date('2026-05-15T00:00:00Z'),
      revokedBy: 'user_1',
    });
    expect(policy.stateOf(rec, midYear)).toBe('revoked');
    expect(policy.isAiEligible(rec, midYear)).toBe(false);
  });
});
