export const SIGHTING_TRAIL_CHANGED_EVENT = 'sighting.trail.changed';
export const VERIFICATION_PAUSED_EVENT = 'verification.paused';
export const VERIFICATION_DECIDED_EVENT = 'verification.decided';

export interface SightingTrailChangedEvent {
  caseId: string;
  sightingId: string;
  demotedCount: number;
  ts: string;
}

export interface VerificationPausedEvent {
  reason: string;
  overrideRate?: number;
  ts: string;
}
