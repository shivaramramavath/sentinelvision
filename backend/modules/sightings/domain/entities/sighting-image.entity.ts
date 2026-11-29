import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';
import type { SightingImageKind } from '../enums/sighting.enums.js';

export interface SightingImageProps {
  id: string;
  sightingId: string;
  caseId: string;
  kind: SightingImageKind;
  publicId: string;
  sha256: string;
  quality: number | null;
  ledgerSeq: number | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class SightingImageEntity extends BaseEntity {
  readonly sightingId: string;
  readonly caseId: string;
  readonly kind: SightingImageKind;
  readonly publicId: string;
  readonly sha256: string;
  readonly quality: number | null;
  readonly ledgerSeq: number | null;

  constructor(props: SightingImageProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.sightingId = props.sightingId;
    this.caseId = props.caseId;
    this.kind = props.kind;
    this.publicId = props.publicId;
    this.sha256 = props.sha256;
    this.quality = props.quality;
    this.ledgerSeq = props.ledgerSeq;
  }
}
