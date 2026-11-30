import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type {
  ISettingsService,
  ISystemSettingRepository,
  SystemSettingsBundle,
} from '../../domain/interfaces/system-setting-repository.interface.js';
import { SettingsObjectCacheService } from '../../infrastructure/cache/settings-object-cache.service.js';
import { SYSTEM_SETTING_REPOSITORY } from '../../settings.tokens.js';

export const DEFAULT_SYSTEM_SETTINGS: SystemSettingsBundle = {
  retention: {
    candidatesDays: 90,
    evidenceDays: 365,
    notificationsDays: 180,
    closedCaseAssetsDays: 365,
  },
  verification: {
    autoVerifyEnabled: true,
    spotCheckRate: 0.1,
    segmentGapHours: 6,
    dwellMergeSec: 300,
    overridePauseLimit: 0.05,
  },
  siteTimezone: 'UTC',
  defaultAllowTraining: false,
};

@Injectable()
export class SettingsService implements ISettingsService {
  constructor(
    @Inject(SYSTEM_SETTING_REPOSITORY)
    private readonly repo: ISystemSettingRepository,
    private readonly cache: SettingsObjectCacheService,
    private readonly events: EventEmitter2,
  ) {}

  async getAll(): Promise<SystemSettingsBundle> {
    return this.cache.getOrLoad('all', async () => {
      const rows = await this.repo.listAll();
      const map = new Map<string, unknown>(rows.map((r) => [r.key, r.value]));
      return {
        retention:
          (map.get('retention') as SystemSettingsBundle['retention']) ??
          DEFAULT_SYSTEM_SETTINGS.retention,
        verification:
          (map.get('verification') as SystemSettingsBundle['verification']) ??
          DEFAULT_SYSTEM_SETTINGS.verification,
        siteTimezone:
          (map.get('siteTimezone') as string) ??
          DEFAULT_SYSTEM_SETTINGS.siteTimezone,
        defaultAllowTraining:
          typeof map.get('defaultAllowTraining') === 'boolean'
            ? (map.get('defaultAllowTraining') as boolean)
            : DEFAULT_SYSTEM_SETTINGS.defaultAllowTraining,
      };
    });
  }

  async updateKey(
    key: string,
    value: unknown,
    actorId: string,
  ): Promise<SystemSettingsBundle> {
    if (
      ![
        'retention',
        'verification',
        'siteTimezone',
        'defaultAllowTraining',
      ].includes(key)
    ) {
      throw new BadRequestException(`Unknown setting key "${key}"`);
    }
    await this.repo.upsertKey(key, value, actorId);
    await this.cache.invalidate('all').catch(() => undefined);
    this.events.emit('settings.updated', { key, updatedBy: actorId });
    return this.getAll();
  }
}
