import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';
import type {
  NotificationSeverity,
  NotificationType,
} from '../enums/alert.enums.js';

export interface NotificationProps {
  id: string;
  userId: string;
  type: NotificationType;
  severity: NotificationSeverity;
  actionRequired: boolean;
  title: string;
  body?: string;
  caseId?: string;
  candidateId?: string;
  sightingId?: string;
  band?: string;
  reasons?: string[];
  readAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class NotificationEntity extends BaseEntity {
  readonly userId: string;
  readonly type: NotificationType;
  readonly severity: NotificationSeverity;
  readonly actionRequired: boolean;
  readonly title: string;
  readonly body?: string;
  readonly caseId?: string;
  readonly candidateId?: string;
  readonly sightingId?: string;
  readonly band?: string;
  readonly reasons: string[];
  readonly readAt: Date | null;

  constructor(props: NotificationProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.userId = props.userId;
    this.type = props.type;
    this.severity = props.severity;
    this.actionRequired = props.actionRequired;
    this.title = props.title;
    this.body = props.body;
    this.caseId = props.caseId;
    this.candidateId = props.candidateId;
    this.sightingId = props.sightingId;
    this.band = props.band;
    this.reasons = props.reasons ?? [];
    this.readAt = props.readAt ?? null;
  }
}
