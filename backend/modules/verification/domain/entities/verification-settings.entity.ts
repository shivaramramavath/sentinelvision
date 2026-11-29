import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';

export interface VerificationThresholds {
  auto: number;
  faceOnlyStrict: number;
  margin: number;
}

export interface VerificationSettingsProps {
  id: string;
  globalEnabled: boolean;
  spotCheckRate: number;
  thresholds: VerificationThresholds;
  segmentGapHours: number;
  dwellMergeMinutes: number;
  overrideRateLimit: number;
  overrideWindow: number;
  reminderMinutes: number;
  escalationMinutes: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export class VerificationSettingsEntity extends BaseEntity {
  readonly globalEnabled: boolean;
  readonly spotCheckRate: number;
  readonly thresholds: VerificationThresholds;
  readonly segmentGapHours: number;
  readonly dwellMergeMinutes: number;
  readonly overrideRateLimit: number;
  readonly overrideWindow: number;
  readonly reminderMinutes: number;
  readonly escalationMinutes: number;

  constructor(props: VerificationSettingsProps) {
    super({
      id: props.id,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
      deletedAt: props.deletedAt,
    });
    this.globalEnabled = props.globalEnabled;
    this.spotCheckRate = props.spotCheckRate;
    this.thresholds = props.thresholds;
    this.segmentGapHours = props.segmentGapHours;
    this.dwellMergeMinutes = props.dwellMergeMinutes;
    this.overrideRateLimit = props.overrideRateLimit;
    this.overrideWindow = props.overrideWindow;
    this.reminderMinutes = props.reminderMinutes;
    this.escalationMinutes = props.escalationMinutes;
  }
}
