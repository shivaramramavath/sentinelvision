import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export interface CalibrationLabelProps {
  id: string;
  caseId: string;
  candidateId?: string;
  sightingId?: string;
  features: Record<string, number>;
  label: 0 | 1;
  source: string;
  quality?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class CalibrationLabelEntity extends BaseEntity {
  readonly caseId: string;
  readonly candidateId?: string;
  readonly sightingId?: string;
  readonly features: Record<string, number>;
  readonly label: 0 | 1;
  readonly source: string;
  readonly quality?: string;

  constructor(props: CalibrationLabelProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.caseId = props.caseId;
    this.candidateId = props.candidateId;
    this.sightingId = props.sightingId;
    this.features = props.features;
    this.label = props.label;
    this.source = props.source;
    this.quality = props.quality;
  }
}
