import type {
  Bands,
  ThresholdProfileEntity,
  ThresholdScope,
  VerifyThresholds,
} from '../entities/threshold-profile.entity.js';

export interface IThresholdProfileRepository {
  findActiveDefault(): Promise<ThresholdProfileEntity | null>;
  upsertDefault(input: {
    scope: ThresholdScope;
    scopeRef?: string;
    bands: Bands;
    reidOnlyBands: Bands;
    verify: VerifyThresholds;
    active: boolean;
  }): Promise<ThresholdProfileEntity>;
}
