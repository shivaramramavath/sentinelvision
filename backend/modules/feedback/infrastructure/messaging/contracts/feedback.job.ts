export interface FeedbackJob {
  type: 'hard_negative' | 'promotion';
  caseId: string;
  candidateId?: string;
  sightingId?: string;
  source?: string;
}
