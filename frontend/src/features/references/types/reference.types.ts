export type EnrollmentStatus = 'pending' | 'enrolled' | 'rejected' | 'failed';
export type ReferenceSource = 'uploaded' | 'promoted';
export type ReferenceModality = 'face' | 'reid';
export type PhotoCheckVerdict = 'good' | 'limited' | 'unusable';

export interface ReferenceDto {
  id: string;
  caseId: string;
  thumbUrl: string;
  url: string;
  urlExpiresAt: string;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  source: ReferenceSource;
  enrollmentStatus: EnrollmentStatus;
  modalities?: ReferenceModality[];
  poseBin?: string;
  rejectReason?: string;
  createdAt: string;
}

export interface PhotoCheckResultDto {
  verdict: PhotoCheckVerdict;
  modalities: ReferenceModality[];
  reasons: string[];
}
