import { Inject, Injectable, Optional } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  type SightingDto,
  SightingMapper,
} from '../../../sightings/application/mappers/sighting.mapper.js';
import type { ISightingRepository } from '../../../sightings/domain/interfaces/sighting-repository.interface.js';
import { SIGHTING_REPOSITORY } from '../../../sightings/sightings.tokens.js';

@Injectable()
export class SampleSpotChecksUseCase extends BaseUseCase<
  string | undefined,
  SightingDto[]
> {
  protected readonly useCaseName = 'SampleSpotChecksUseCase';

  constructor(
    @Inject(SIGHTING_REPOSITORY)
    private readonly sightingRepo: ISightingRepository,
    private readonly mapper: SightingMapper,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  protected async run(caseId?: string): Promise<SightingDto[]> {
    const timeZone = this.config?.SITE_TIMEZONE ?? 'UTC';
    const rows = caseId
      ? await this.sightingRepo.findByCaseId(caseId)
      : await this.sightingRepo.find(
          { spotCheck: true },
          { sort: { firstSeenUtc: -1 } },
        );

    return rows
      .filter((s) => s.spotCheck)
      .map((s) => this.mapper.toDto(s, { timeZone }));
  }
}
