import { Injectable } from '@nestjs/common';
import { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { VerificationSettingsEntity } from '../../domain/entities/verification-settings.entity.js';
import type { VerificationSettingsDocument } from '../../infrastructure/schemas/verification-settings.schema.js';

export interface VerificationSettingsDto {
  id: string;
  globalEnabled: boolean;
  spotCheckRate: number;
  thresholds: { auto: number; faceOnlyStrict: number; margin: number };
  segmentGapHours: number;
  dwellMergeMinutes: number;
  overrideRateLimit: number;
  overrideWindow: number;
  reminderMinutes: number;
  escalationMinutes: number;
}

@Injectable()
export class VerificationSettingsMapper extends BaseMapper<
  VerificationSettingsEntity,
  VerificationSettingsDocument,
  VerificationSettingsDto
> {
  toDomain(doc: VerificationSettingsDocument): VerificationSettingsEntity {
    return new VerificationSettingsEntity({
      id: String(doc._id),
      globalEnabled: doc.globalEnabled ?? true,
      spotCheckRate: doc.spotCheckRate ?? 0.1,
      thresholds: doc.thresholds ?? {
        auto: 0.9,
        faceOnlyStrict: 0.95,
        margin: 0.12,
      },
      segmentGapHours: doc.segmentGapHours ?? 6,
      dwellMergeMinutes: doc.dwellMergeMinutes ?? 5,
      overrideRateLimit: doc.overrideRateLimit ?? 0.15,
      overrideWindow: doc.overrideWindow ?? 50,
      reminderMinutes: doc.reminderMinutes ?? 10,
      escalationMinutes: doc.escalationMinutes ?? 30,
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
      deletedAt: doc.deletedAt ? new Date(doc.deletedAt) : null,
    });
  }

  toPersistence(entity: VerificationSettingsEntity): Record<string, unknown> {
    return {
      key: 'singleton',
      globalEnabled: entity.globalEnabled,
      spotCheckRate: entity.spotCheckRate,
      thresholds: entity.thresholds,
      segmentGapHours: entity.segmentGapHours,
      dwellMergeMinutes: entity.dwellMergeMinutes,
      overrideRateLimit: entity.overrideRateLimit,
      overrideWindow: entity.overrideWindow,
      reminderMinutes: entity.reminderMinutes,
      escalationMinutes: entity.escalationMinutes,
    };
  }

  toDto(entity: VerificationSettingsEntity): VerificationSettingsDto {
    return {
      id: entity.id,
      globalEnabled: entity.globalEnabled,
      spotCheckRate: entity.spotCheckRate,
      thresholds: entity.thresholds,
      segmentGapHours: entity.segmentGapHours,
      dwellMergeMinutes: entity.dwellMergeMinutes,
      overrideRateLimit: entity.overrideRateLimit,
      overrideWindow: entity.overrideWindow,
      reminderMinutes: entity.reminderMinutes,
      escalationMinutes: entity.escalationMinutes,
    };
  }
}
