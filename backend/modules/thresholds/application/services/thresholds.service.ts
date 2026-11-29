import { Inject, Injectable } from '@nestjs/common';
import type { IThresholdProfileRepository } from '../../domain/interfaces/threshold-profile-repository.interface.js';
import { ThresholdsListCacheService } from '../../infrastructure/cache/thresholds-list-cache.service.js';
import { THRESHOLD_PROFILE_REPOSITORY } from '../../thresholds.tokens.js';
import type { ThresholdProfileDto } from '../dto/threshold-profile.dto.js';
import { ThresholdProfileMapper } from '../mappers/threshold-profile.mapper.js';

export const DEFAULT_THRESHOLDS_CONFIG = {
  scope: 'default' as const,
  bands: { low: 0.45, medium: 0.65, high: 0.85 },
  reidOnlyBands: { low: 0.6, medium: 0.78, high: 0.92 },
  verify: { auto: 0.9, faceOnlyStrict: 0.95, margin: 0.12 },
  active: true,
};

@Injectable()
export class ThresholdsService {
  constructor(
    @Inject(THRESHOLD_PROFILE_REPOSITORY)
    private readonly repo: IThresholdProfileRepository,
    private readonly mapper: ThresholdProfileMapper,
    private readonly cache: ThresholdsListCacheService,
  ) {}

  async getActiveDefault(): Promise<ThresholdProfileDto> {
    return this.cache.getOrLoad({ scope: 'default' }, async () => {
      const existing = await this.repo.findActiveDefault();
      if (existing) {
        return this.mapper.toDto(existing);
      }
      const seeded = await this.repo.upsertDefault(DEFAULT_THRESHOLDS_CONFIG);
      return this.mapper.toDto(seeded);
    });
  }
}
