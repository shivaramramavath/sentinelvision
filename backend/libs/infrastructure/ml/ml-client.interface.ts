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
  referenceId: string;
  modality: 'face' | 'reid';
  score: number;
}

export interface IMlClient {
  enroll(req: EnrollRequest): Promise<EnrollResponse>;
  embedReid(image: Buffer): Promise<number[]>;
  match(images: Buffer[]): Promise<MatchResult[]>;
  deleteByCase(caseId: string): Promise<void>;
  deleteByReference(referenceId: string): Promise<void>;
  reloadModels(): Promise<void>;
}
