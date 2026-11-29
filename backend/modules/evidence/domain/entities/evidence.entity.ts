import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';
import type { EvidenceKind } from '../enums/evidence.enums.js';

export interface EvidenceProps {
  id: string;
  candidateId: string;
  caseId: string;
  kind: EvidenceKind;
  publicId: string;
  sha256: string;
  ledgerSeq: number | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class EvidenceEntity extends BaseEntity {
  readonly candidateId: string;
  readonly caseId: string;
  readonly kind: EvidenceKind;
  readonly publicId: string;
  readonly sha256: string;
  readonly ledgerSeq: number | null;

  constructor(props: EvidenceProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.candidateId = props.candidateId;
    this.caseId = props.caseId;
    this.kind = props.kind;
    this.publicId = props.publicId;
    this.sha256 = props.sha256;
    this.ledgerSeq = props.ledgerSeq;
  }
}
