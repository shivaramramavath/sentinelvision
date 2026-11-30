import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export interface TrainingDatasetProps {
  id: string;
  version: string;
  manifestSha256: string;
  counts: Record<string, number>;
  caseIds: string[];
  splits: Record<string, string[]>;
  createdBy: string;
  expiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class TrainingDatasetEntity extends BaseEntity {
  readonly version: string;
  readonly manifestSha256: string;
  readonly counts: Record<string, number>;
  readonly caseIds: string[];
  readonly splits: Record<string, string[]>;
  readonly createdBy: string;
  readonly expiresAt?: Date;

  constructor(props: TrainingDatasetProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.version = props.version;
    this.manifestSha256 = props.manifestSha256;
    this.counts = props.counts;
    this.caseIds = props.caseIds;
    this.splits = props.splits;
    this.createdBy = props.createdBy;
    this.expiresAt = props.expiresAt;
  }
}
