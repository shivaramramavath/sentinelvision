import {
  BaseEntity,
  type BaseEntityProps,
} from '../../../../libs/core/domain/entities/base.entity.js';

export interface ConsentRecordProps extends BaseEntityProps {
  cameraId: string;
  authorisationRef: string;
  owner: string;
  purpose: string;
  legalBasis: string;
  validFrom: Date;
  validTo: Date;
  signageConfirmed: boolean;
  notes?: string;
  revokedAt?: Date;
  revokedBy?: string;
}

export class ConsentRecordEntity extends BaseEntity {
  readonly cameraId: string;
  readonly authorisationRef: string;
  readonly owner: string;
  readonly purpose: string;
  readonly legalBasis: string;
  readonly validFrom: Date;
  readonly validTo: Date;
  readonly signageConfirmed: boolean;
  readonly notes?: string;
  readonly revokedAt?: Date;
  readonly revokedBy?: string;

  private constructor(props: ConsentRecordProps) {
    super(props);
    this.cameraId = props.cameraId;
    this.authorisationRef = props.authorisationRef;
    this.owner = props.owner;
    this.purpose = props.purpose;
    this.legalBasis = props.legalBasis;
    this.validFrom = props.validFrom;
    this.validTo = props.validTo;
    this.signageConfirmed = props.signageConfirmed;
    this.notes = props.notes;
    this.revokedAt = props.revokedAt;
    this.revokedBy = props.revokedBy;
  }

  static create(props: ConsentRecordProps): ConsentRecordEntity {
    return new ConsentRecordEntity(props);
  }
}
