import {
  BaseEntity,
  type BaseEntityProps,
} from '../../../../libs/core/domain/entities/base.entity.js';
import type {
  EnrollmentStatus,
  ReferenceModality,
  ReferenceSource,
} from '../enums/reference.enums.js';

export interface ReferenceImageProps extends BaseEntityProps {
  caseId: string;
  publicId: string;
  sha256: string;
  width: number;
  height: number;
  bytes: number;
  source: ReferenceSource;
  poseBin?: string;
  quality?: number;
  vectorIds: string[];
  modelVersion?: string;
  enrollmentStatus: EnrollmentStatus;
  modalities?: ReferenceModality[];
  rejectReason?: string;
  uploadedBy: string;
}

export class ReferenceImageEntity extends BaseEntity {
  readonly caseId: string;
  readonly publicId: string;
  readonly sha256: string;
  readonly width: number;
  readonly height: number;
  readonly bytes: number;
  readonly source: ReferenceSource;
  readonly poseBin?: string;
  readonly quality?: number;
  readonly vectorIds: string[];
  readonly modelVersion?: string;
  readonly enrollmentStatus: EnrollmentStatus;
  readonly modalities?: ReferenceModality[];
  readonly rejectReason?: string;
  readonly uploadedBy: string;

  private constructor(props: ReferenceImageProps) {
    super(props);
    this.caseId = props.caseId;
    this.publicId = props.publicId;
    this.sha256 = props.sha256;
    this.width = props.width;
    this.height = props.height;
    this.bytes = props.bytes;
    this.source = props.source;
    this.poseBin = props.poseBin;
    this.quality = props.quality;
    this.vectorIds = props.vectorIds;
    this.modelVersion = props.modelVersion;
    this.enrollmentStatus = props.enrollmentStatus;
    this.modalities = props.modalities;
    this.rejectReason = props.rejectReason;
    this.uploadedBy = props.uploadedBy;
  }

  static create(props: ReferenceImageProps): ReferenceImageEntity {
    return new ReferenceImageEntity(props);
  }
}
