import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export type ReportStatus = 'queued' | 'ready' | 'failed';

export interface ReportProps {
  id: string;
  caseId: string;
  status: ReportStatus;
  publicId?: string;
  sha256?: string;
  requestedBy: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class ReportEntity extends BaseEntity {
  readonly caseId: string;
  readonly status: ReportStatus;
  readonly publicId?: string;
  readonly sha256?: string;
  readonly requestedBy: string;

  constructor(props: ReportProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.caseId = props.caseId;
    this.status = props.status;
    this.publicId = props.publicId;
    this.sha256 = props.sha256;
    this.requestedBy = props.requestedBy;
  }
}
