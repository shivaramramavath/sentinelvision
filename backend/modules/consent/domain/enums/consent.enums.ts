export type ConsentState =
  'valid' | 'expiring' | 'expired' | 'revoked' | 'missing';

export const CONSENT_PURPOSE_MISSING_PERSON = 'missing-person-search';
export const CONSENT_EXPIRING_WARNING_DAYS = 14;
