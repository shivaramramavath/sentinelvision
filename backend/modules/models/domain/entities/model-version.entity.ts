import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export type ModelVersionStatus = 'pending' | 'active' | 'retired';

export interface ModelVersionProps {
  id: string;
  name: string;
  version: string;
  status: ModelVersionStatus;
  metrics: Record<string, number>;
  datasetSha256: string;
  embeddingDim?: number;
  embeddingVersion?: string;
  activatedBy?: string;
  activatedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export class ModelVersionEntity extends BaseEntity {
  name: string;
  version: string;
  status: ModelVersionStatus;
  metrics: Record<string, number>;
  datasetSha256: string;
  embeddingDim?: number;
  embeddingVersion?: string;
  activatedBy?: string;
  activatedAt?: Date;

  constructor(props: ModelVersionProps) {
    const now = new Date();
    super({
      id: props.id,
      createdAt: props.createdAt ?? now,
      updatedAt: props.updatedAt ?? now,
      deletedAt: null,
    });
    this.name = props.name;
    this.version = props.version;
    this.status = props.status;
    this.metrics = props.metrics;
    this.datasetSha256 = props.datasetSha256;
    this.embeddingDim = props.embeddingDim;
    this.embeddingVersion = props.embeddingVersion;
    this.activatedBy = props.activatedBy;
    this.activatedAt = props.activatedAt;
  }
}
