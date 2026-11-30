import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { SystemSettingEntity } from '../entities/system-setting.entity.js';

export interface RetentionSettings {
  candidatesDays: number;
  evidenceDays: number;
  notificationsDays: number;
  closedCaseAssetsDays: number;
}

export interface VerificationGlobalSettings {
  autoVerifyEnabled: boolean;
  spotCheckRate: number;
  segmentGapHours: number;
  dwellMergeSec: number;
  overridePauseLimit: number;
}

export interface SystemSettingsBundle {
  retention: RetentionSettings;
  verification: VerificationGlobalSettings;
  siteTimezone: string;
  defaultAllowTraining: boolean;
}

export interface ISystemSettingRepository extends IRepository<SystemSettingEntity> {
  upsertKey(
    key: string,
    value: unknown,
    updatedBy: string,
  ): Promise<SystemSettingEntity>;
  listAll(): Promise<SystemSettingEntity[]>;
}

export interface ISettingsService {
  getAll(): Promise<SystemSettingsBundle>;
  updateKey(
    key: string,
    value: unknown,
    actorId: string,
  ): Promise<SystemSettingsBundle>;
}
