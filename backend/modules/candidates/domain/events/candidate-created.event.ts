import type { Band } from '../enums/candidate.enums.js';

export const CANDIDATE_CREATED_EVENT = 'candidate.created';

export interface CandidateCreatedEvent {
  candidateId: string;
  eventId: string;
  caseId: string;
  cameraId: string;
  trackId: string;
  tsUtc: string;
  probability: number;
  band: Band;
  modalities: Array<'face' | 'reid'>;
  location: { lat: number; lng: number } | null;
  verification: Record<string, unknown> | null;
}
