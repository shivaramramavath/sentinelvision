export const ML_CLIENT = Symbol('ML_CLIENT');

export interface EnrollRequest {
  caseId: string;
  referenceId: string;
  imageUrl: string;
  source: 'uploaded' | 'promoted';
}

export interface EnrollResponse {
  status: 'enrolled' | 'rejected';
  modalities: Array<'face' | 'reid'>;
  poseBin: string | null;
  quality: number | null;
  modelVersion: string;
  vectorIds: string[];
  rejectReason: string | null;
}

export interface MatchResult {
  caseId: string;
  referenceId?: string;
  modality?: 'face' | 'reid';
  band: 'low' | 'medium' | 'high';
  modalities: Array<'face' | 'reid'>;
  probability: number;
  matchedReferenceIds: string[];
  score: number;
}

export interface TrailUpsertRequest {
  sightingId: string;
  caseId: string;
  cameraId: string;
  ts: number;
  images: { face?: string; reid?: string };
}

export interface TrailDeleteRequest {
  sightingId?: string;
  caseId?: string;
}

export interface IMlClient {
  enroll(req: EnrollRequest): Promise<EnrollResponse>;
  embedReid(image: Buffer): Promise<number[]>;
  match(images: Buffer[]): Promise<MatchResult[]>;
  deleteByCase(caseId: string): Promise<void>;
  deleteByReference(referenceId: string): Promise<void>;
  reloadModels(): Promise<void>;
  trailUpsert(req: TrailUpsertRequest): Promise<{ vectorIds: string[] }>;
  trailDelete(req: TrailDeleteRequest): Promise<void>;
}
