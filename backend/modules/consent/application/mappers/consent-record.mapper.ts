import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { ConsentRecordEntity } from '../../domain/entities/consent-record.entity.js';
import type { ConsentState } from '../../domain/enums/consent.enums.js';
import type { ConsentRecordDocument } from '../../infrastructure/schemas/consent-record.schema.js';
import type { ConsentRecordDto } from '../dto/consent.dto.js';

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : String(value);
}

@Injectable()
export class ConsentRecordMapper extends BaseMapper<
  ConsentRecordEntity,
  ConsentRecordDocument,
  ConsentRecordDto
> {
  toDto(
    entity: ConsentRecordEntity,
    state: ConsentState = 'valid',
    aiEligible = false,
    daysRemaining?: number,
  ): ConsentRecordDto {
    return {
      id: entity.id,
      cameraId: entity.cameraId,
      authorisationRef: entity.authorisationRef,
      owner: entity.owner,
      purpose: entity.purpose,
      legalBasis: entity.legalBasis,
      validFrom: toIso(entity.validFrom),
      validTo: toIso(entity.validTo),
      signageConfirmed: entity.signageConfirmed,
      ...(entity.notes !== undefined ? { notes: entity.notes } : {}),
      ...(entity.revokedAt ? { revokedAt: toIso(entity.revokedAt) } : {}),
      ...(entity.revokedBy !== undefined
        ? { revokedBy: entity.revokedBy }
        : {}),
      state,
      aiEligible,
      ...(daysRemaining !== undefined ? { daysRemaining } : {}),
      createdAt: toIso(entity.createdAt),
      updatedAt: toIso(entity.updatedAt),
    };
  }

  toDomain(doc: ConsentRecordDocument): ConsentRecordEntity {
    return ConsentRecordEntity.create({
      id: String(doc._id),
      cameraId: doc.cameraId,
      authorisationRef: doc.authorisationRef,
      owner: doc.owner,
      purpose: doc.purpose,
      legalBasis: doc.legalBasis,
      validFrom: doc.validFrom,
      validTo: doc.validTo,
      signageConfirmed: doc.signageConfirmed ?? false,
      notes: doc.notes,
      revokedAt: doc.revokedAt,
      revokedBy: doc.revokedBy,
      createdAt: doc.createdAt ?? new Date(),
      updatedAt: doc.updatedAt ?? new Date(),
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(entity: Partial<ConsentRecordEntity>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    if (entity.cameraId !== undefined) out.cameraId = entity.cameraId;
    if (entity.authorisationRef !== undefined)
      out.authorisationRef = entity.authorisationRef;
    if (entity.owner !== undefined) out.owner = entity.owner;
    if (entity.purpose !== undefined) out.purpose = entity.purpose;
    if (entity.legalBasis !== undefined) out.legalBasis = entity.legalBasis;
    if (entity.validFrom !== undefined) out.validFrom = entity.validFrom;
    if (entity.validTo !== undefined) out.validTo = entity.validTo;
    if (entity.signageConfirmed !== undefined)
      out.signageConfirmed = entity.signageConfirmed;
    if (entity.notes !== undefined) out.notes = entity.notes;
    if (entity.revokedAt !== undefined) out.revokedAt = entity.revokedAt;
    if (entity.revokedBy !== undefined) out.revokedBy = entity.revokedBy;
    if (entity.deletedAt !== undefined) out.deletedAt = entity.deletedAt;
    return out;
  }
}
