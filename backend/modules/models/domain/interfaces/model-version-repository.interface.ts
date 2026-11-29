import type { ModelVersionEntity } from '../entities/model-version.entity.js';

export interface IModelVersionRepository {
  listAll(name?: string): Promise<ModelVersionEntity[]>;
  findByNameAndVersion(
    name: string,
    version: string,
  ): Promise<ModelVersionEntity | null>;
  findActiveByName(name: string): Promise<ModelVersionEntity | null>;
  findLatestRetiredByName(name: string): Promise<ModelVersionEntity | null>;
  upsertPending(input: {
    name: string;
    version: string;
    metrics: Record<string, number>;
    datasetSha256: string;
    embeddingDim?: number;
    embeddingVersion?: string;
  }): Promise<ModelVersionEntity>;
  retireActiveForName(name: string): Promise<void>;
  markActive(
    name: string,
    version: string,
    actorId: string,
    at: Date,
  ): Promise<ModelVersionEntity>;
}
