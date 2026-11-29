export const CANDIDATE_CONFIRMED_EVENT = 'candidate.confirmed';
export const SIGHTING_CONFIRMED_EVENT = 'sighting.confirmed';
export const REVIEW_COMPLETED_EVENT = 'review.completed';

export interface ReviewCompletedEvent {
  targetType: 'candidate' | 'sighting';
  targetId: string;
  caseId: string;
  decision: 'confirmed' | 'rejected' | 'awaiting_second_approval';
  actorId: string;
  ts: string;
}
