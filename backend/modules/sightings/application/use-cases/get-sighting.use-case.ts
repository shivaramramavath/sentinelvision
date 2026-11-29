import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { ISightingImageRepository } from '../../domain/interfaces/sighting-image-repository.interface.js';
import type { ISightingRepository } from '../../domain/interfaces/sighting-repository.interface.js';
import { SightingsObjectCacheService } from '../../infrastructure/cache/sightings-object-cache.service.js';
import {
  SIGHTING_IMAGE_REPOSITORY,
  SIGHTING_REPOSITORY,
} from '../../sightings.tokens.js';
import {
  type SightingDto,
  SightingMapper,
} from '../mappers/sighting.mapper.js';

@Injectable()
export class GetSightingUseCase extends BaseUseCase<string, SightingDto> {
  protected readonly useCaseName = 'GetSightingUseCase';

  constructor(
    @Inject(SIGHTING_REPOSITORY)
    private readonly repo: ISightingRepository,
    @Inject(SIGHTING_IMAGE_REPOSITORY)
    private readonly imageRepo: ISightingImageRepository,
    private readonly mapper: SightingMapper,
    private readonly objectCache: SightingsObjectCacheService,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  protected async run(id: string): Promise<SightingDto> {
    let sighting = await this.objectCache.get(id);
    if (!sighting) {
      sighting = await this.repo.findById(id);
      if (sighting) {
        await this.objectCache.set(id, sighting);
      }
    }
    if (!sighting) {
      throw new NotFoundException(`Sighting '${id}' not found`);
    }

    const images = await this.imageRepo.findBySightingId(sighting.id);
    const timeZone = this.config?.SITE_TIMEZONE ?? 'UTC';
    return this.mapper.toDto(sighting, {
      timeZone,
      images: images.map((img) => ({
        id: img.id,
        kind: img.kind,
        thumbUrl: `/api/v1/sightings/${sighting.id}/images/${img.id}/signed-url`,
      })),
    });
  }
}
