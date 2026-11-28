import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';
import type { ApprovalStatus } from '../enums/approval-status.enum.js';

export interface CameraDeviceProps {
  id: string;
  ownerId: string;
  name: string;
  fingerprint: string;
  userAgent: string;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: Date;
  cameraId?: string;
  deletedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class CameraDeviceEntity extends BaseEntity {
  ownerId: string;
  name: string;
  fingerprint: string;
  userAgent: string;
  approvalStatus: ApprovalStatus;
  approvedBy?: string;
  approvedAt?: Date;
  cameraId?: string;

  constructor(props: CameraDeviceProps) {
    super({
      id: props.id,
      createdAt: props.createdAt ?? new Date(),
      updatedAt: props.updatedAt ?? new Date(),
      deletedAt: props.deletedAt,
    });
    this.ownerId = props.ownerId;
    this.name = props.name;
    this.fingerprint = props.fingerprint;
    this.userAgent = props.userAgent;
    this.approvalStatus = props.approvalStatus;
    this.approvedBy = props.approvedBy;
    this.approvedAt = props.approvedAt;
    this.cameraId = props.cameraId;
  }
}
