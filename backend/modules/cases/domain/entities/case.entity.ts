import {
  BaseEntity,
  type BaseEntityProps,
} from '../../../../libs/core/domain/entities/base.entity.js';
import type {
  CaseGender,
  CasePriority,
  CaseStatus,
} from '../enums/case.enums.js';

export interface CaseLastSeen {
  placeText: string;
  lat: number;
  lng: number;
  time: Date;
}

export interface CaseReporter {
  name: string;
  phone: string;
  relation: string;
}

export interface CaseEntityProps extends BaseEntityProps {
  caseNumber: string;
  personName: string;
  age?: number;
  gender?: CaseGender;
  heightCm?: number;
  clothing?: string;
  bag?: string;
  distinguishingMarks?: string;
  lastSeen?: CaseLastSeen;
  reporter?: CaseReporter;
  status: CaseStatus;
  priority: CasePriority;
  createdBy: string;
  activatedAt?: Date;
  closedBy?: string;
  closedAt?: Date;
  closeReason?: string;
  autoVerify: boolean;
  allowTraining: boolean;
  legalHold: boolean;
}

export class CaseEntity extends BaseEntity {
  readonly caseNumber: string;
  readonly personName: string;
  readonly age?: number;
  readonly gender?: CaseGender;
  readonly heightCm?: number;
  readonly clothing?: string;
  readonly bag?: string;
  readonly distinguishingMarks?: string;
  readonly lastSeen?: CaseLastSeen;
  readonly reporter?: CaseReporter;
  readonly status: CaseStatus;
  readonly priority: CasePriority;
  readonly createdBy: string;
  readonly activatedAt?: Date;
  readonly closedBy?: string;
  readonly closedAt?: Date;
  readonly closeReason?: string;
  readonly autoVerify: boolean;
  readonly allowTraining: boolean;
  readonly legalHold: boolean;

  private constructor(props: CaseEntityProps) {
    super(props);
    this.caseNumber = props.caseNumber;
    this.personName = props.personName;
    this.age = props.age;
    this.gender = props.gender;
    this.heightCm = props.heightCm;
    this.clothing = props.clothing;
    this.bag = props.bag;
    this.distinguishingMarks = props.distinguishingMarks;
    this.lastSeen = props.lastSeen;
    this.reporter = props.reporter;
    this.status = props.status;
    this.priority = props.priority;
    this.createdBy = props.createdBy;
    this.activatedAt = props.activatedAt;
    this.closedBy = props.closedBy;
    this.closedAt = props.closedAt;
    this.closeReason = props.closeReason;
    this.autoVerify = props.autoVerify;
    this.allowTraining = props.allowTraining;
    this.legalHold = props.legalHold;
  }

  static create(props: CaseEntityProps): CaseEntity {
    return new CaseEntity(props);
  }
}
