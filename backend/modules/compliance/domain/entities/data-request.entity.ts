import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export type DataRequestType = 'access' | 'erasure';
export type DataRequestStatus = 'open' | 'in_progress' | 'done' | 'rejected';

export interface DataRequestProps {
  id: string;
  type: DataRequestType;
  subjectRef: string;
  status: DataRequestStatus;
  handledBy?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class DataRequestEntity extends BaseEntity {
  readonly type: DataRequestType;
  readonly subjectRef: string;
  readonly status: DataRequestStatus;
  readonly handledBy?: string;
  readonly notes?: string;

  constructor(props: DataRequestProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.type = props.type;
    this.subjectRef = props.subjectRef;
    this.status = props.status;
    this.handledBy = props.handledBy;
    this.notes = props.notes;
  }
}
