import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { ReportEntity } from '../../domain/entities/report.entity.js';
import type { ReportDocument } from '../../infrastructure/schemas/report.schema.js';

export interface ReportDto {
  id: string;
  caseId: string;
  status: 'queued' | 'ready' | 'failed';
  publicId?: string;
  sha256?: string;
  signedUrl?: string;
  requestedBy: string;
  createdAt: string;
}

@Injectable()
export class ReportMapper extends BaseMapper<
  ReportEntity,
  ReportDocument,
  ReportDto
> {
  toDomain(doc: ReportDocument): ReportEntity {
    return new ReportEntity({
      id: String(doc._id),
      caseId: doc.caseId,
      status: doc.status,
      publicId: doc.publicId,
      sha256: doc.sha256,
      requestedBy: doc.requestedBy,
      createdAt: doc.createdAt ?? new Date(),
      updatedAt: doc.updatedAt ?? new Date(),
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(entity: ReportEntity): Partial<ReportDocument> {
    return {
      caseId: entity.caseId,
      status: entity.status,
      publicId: entity.publicId,
      sha256: entity.sha256,
      requestedBy: entity.requestedBy,
      deletedAt: entity.deletedAt,
    };
  }

  toDto(entity: ReportEntity, signedUrl?: string): ReportDto {
    return {
      id: entity.id,
      caseId: entity.caseId,
      status: entity.status,
      publicId: entity.publicId,
      sha256: entity.sha256,
      signedUrl,
      requestedBy: entity.requestedBy,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
