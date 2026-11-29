import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { NotificationEntity } from '../../domain/entities/notification.entity.js';
import type {
  NotificationSeverity,
  NotificationType,
} from '../../domain/enums/alert.enums.js';
import type { NotificationDocument } from '../../infrastructure/schemas/notification.schema.js';

export interface AlertDto {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  actionRequired: boolean;
  title: string;
  body?: string;
  caseId?: string;
  candidateId?: string;
  sightingId?: string;
  band?: string;
  reasons: string[];
  readAt?: string;
  createdAt: string;
}

@Injectable()
export class NotificationMapper extends BaseMapper<
  NotificationEntity,
  NotificationDocument,
  AlertDto
> {
  toDomain(doc: NotificationDocument): NotificationEntity {
    return new NotificationEntity({
      id: String(doc._id),
      userId: doc.userId,
      type: doc.type,
      severity: doc.severity,
      actionRequired: Boolean(doc.actionRequired),
      title: doc.title,
      body: doc.body,
      caseId: doc.caseId,
      candidateId: doc.candidateId,
      sightingId: doc.sightingId,
      band: doc.band,
      reasons: doc.reasons ?? [],
      readAt: doc.readAt ? new Date(doc.readAt) : null,
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: NotificationEntity): Record<string, unknown> {
    return {
      userId: entity.userId,
      type: entity.type,
      severity: entity.severity,
      actionRequired: entity.actionRequired,
      title: entity.title,
      body: entity.body,
      caseId: entity.caseId,
      candidateId: entity.candidateId,
      sightingId: entity.sightingId,
      band: entity.band,
      reasons: entity.reasons,
      readAt: entity.readAt,
    };
  }

  toDto(entity: NotificationEntity): AlertDto {
    return {
      id: entity.id,
      type: entity.type,
      severity: entity.severity,
      actionRequired: entity.actionRequired,
      title: entity.title,
      body: entity.body,
      caseId: entity.caseId,
      candidateId: entity.candidateId,
      sightingId: entity.sightingId,
      band: entity.band,
      reasons: entity.reasons,
      readAt: entity.readAt ? entity.readAt.toISOString() : undefined,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
