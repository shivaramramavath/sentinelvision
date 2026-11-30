export const GOLD_LABEL_SOURCES = [
  'human_confirmed',
  'human_rejected',
  'spot_check',
] as const;

export type GoldLabelSource = (typeof GOLD_LABEL_SOURCES)[number];

export interface LabelCandidate {
  source: string;
  quality?: string;
  caseId: string;
}

export interface IGoldLabelPolicy {
  isGold(label: LabelCandidate): boolean;
}

export interface TrainingDatasetDto {
  id: string;
  version: string;
  manifestSha256: string;
  counts: Record<string, number>;
  caseIds: string[];
  splits: Record<string, string[]>;
  createdBy: string;
  expiresAt?: string;
  createdAt: string;
}

export interface IDatasetBuilder {
  build(opts: {
    minPairs: number;
    actorId: string;
    retentionDays?: number;
  }): Promise<TrainingDatasetDto>;
}
