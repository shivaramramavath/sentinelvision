import type {
  PhotoCheckVerdict,
  ReferenceModality,
} from '../enums/reference.enums.js';

export interface MlEnrollCheckResult {
  verdict: PhotoCheckVerdict;
  modalities: ReferenceModality[];
  reasons: string[];
}

export interface IMlEnrollCheckClient {
  checkPhoto(
    buffer: Buffer,
    filename: string,
    width: number,
    height: number,
  ): Promise<MlEnrollCheckResult>;
}
