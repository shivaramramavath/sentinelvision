import { Inject, Injectable, Optional } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ISightingImageRepository } from '../../domain/interfaces/sighting-image-repository.interface.js';
import type { ISightingRepository } from '../../domain/interfaces/sighting-repository.interface.js';
import { SightingsListCacheService } from '../../infrastructure/cache/sightings-list-cache.service.js';
import {
  SIGHTING_IMAGE_REPOSITORY,
  SIGHTING_REPOSITORY,
} from '../../sightings.tokens.js';
import {
  type SightingDto,
  SightingMapper,
} from '../mappers/sighting.mapper.js';

@Injectable()
export class ListSightingsUseCase extends BaseUseCase<string, SightingDto[]> {
  protected readonly useCaseName = 'ListSightingsUseCase';

  constructor(
    @Inject(SIGHTING_REPOSITORY)
    private readonly repo: ISightingRepository,
    @Inject(SIGHTING_IMAGE_REPOSITORY)
    private readonly imageRepo: ISightingImageRepository,
    private readonly mapper: SightingMapper,
    private readonly listCache: SightingsListCacheService,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  protected async run(caseId: string): Promise<SightingDto[]> {
    const timeZone = this.config?.SITE_TIMEZONE ?? 'UTC';
    return this.listCache.getOrLoad({ caseId, timeZone }, async () => {
      const sightings = await this.repo.findByCaseId(caseId);
      const imageMap = await this.imageRepo.findBySightingIds(
        sightings.map((s) => s.id),
      );
      return sightings.map((s) =>
        this.mapper.toDto(s, {
          timeZone,
          images: (imageMap[s.id] ?? []).map((img) => ({
            id: img.id,
            kind: img.kind,
            thumbUrl: `/api/v1/sightings/${s.id}/images/${img.id}/signed-url`,
          })),
        }),
      );
    });
  }
}
