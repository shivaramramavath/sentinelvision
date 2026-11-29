export type Band = 'low' | 'medium' | 'high';

export type CandidateStatus = 'pending' | 'awaiting_second_approval' | 'confirmed' | 'rejected';

export type EvidenceStatus = 'pending' | 'stored' | 'failed';

export interface CandidateEvidenceRef {
  id: string;
  kind: string;
  thumbUrl?: string;
}

export interface CandidateDto {
  id: string;
  eventId: string;
  caseId: string;
  caseNumber: string;
  cameraId: string;
  cameraName: string;
  trackId: string;
  ts: string;
  tsUtc: string;
  location: { lat: number; lng: number } | null;
  probability: number;
  band: Band;
  modalities: Array<'face' | 'reid'>;
  status: CandidateStatus;
  evidenceStatus: EvidenceStatus;
  modelVersion: string;
  scores: Record<string, number>;
  evidence: CandidateEvidenceRef[];
  explanationText: string[];
  verification: Record<string, unknown> | null;
}

export interface ListCandidatesParams {
  caseId?: string;
  band?: Band;
  status?: CandidateStatus;
  cursor?: string;
  limit?: number;
}

export interface EvidenceSignedUrlDto {
  id: string;
  url: string;
  sha256: string;
  expiresInSec: number;
}
