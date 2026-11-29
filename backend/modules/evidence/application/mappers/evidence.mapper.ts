import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { EvidenceEntity } from '../../domain/entities/evidence.entity.js';
import type { EvidenceKind } from '../../domain/enums/evidence.enums.js';
import type { EvidenceDocument } from '../../infrastructure/schemas/evidence.schema.js';

export interface EvidenceDto {
  id: string;
  candidateId: string;
  caseId: string;
  kind: EvidenceKind;
  sha256: string;
  ledgerSeq: number | null;
  createdAt: string;
}

@Injectable()
export class EvidenceMapper extends BaseMapper<
  EvidenceEntity,
  EvidenceDocument,
  EvidenceDto
> {
  toDomain(doc: EvidenceDocument): EvidenceEntity {
    return new EvidenceEntity({
      id: String(doc._id),
      candidateId: doc.candidateId,
      caseId: doc.caseId,
      kind: doc.kind,
      publicId: doc.publicId,
      sha256: doc.sha256,
      ledgerSeq: doc.ledgerSeq ?? null,
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: EvidenceEntity): Record<string, unknown> {
    return {
      candidateId: entity.candidateId,
      caseId: entity.caseId,
      kind: entity.kind,
      publicId: entity.publicId,
      sha256: entity.sha256,
      ledgerSeq: entity.ledgerSeq,
    };
  }

  toDto(entity: EvidenceEntity): EvidenceDto {
    return {
      id: entity.id,
      candidateId: entity.candidateId,
      caseId: entity.caseId,
      kind: entity.kind,
      sha256: entity.sha256,
      ledgerSeq: entity.ledgerSeq,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
