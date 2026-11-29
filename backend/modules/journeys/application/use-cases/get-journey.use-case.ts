import { Inject, Injectable } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { IJourneyRepository } from '../../domain/interfaces/journey-repository.interface.js';
import { JourneysObjectCacheService } from '../../infrastructure/cache/journeys-object-cache.service.js';
import { JOURNEY_REPOSITORY } from '../../journeys.tokens.js';
import { type JourneyDto, JourneyMapper } from '../mappers/journey.mapper.js';
import { ComputeJourneyUseCase } from './compute-journey.use-case.js';

@Injectable()
export class GetJourneyUseCase extends BaseUseCase<string, JourneyDto> {
  protected readonly useCaseName = 'GetJourneyUseCase';

  constructor(
    @Inject(JOURNEY_REPOSITORY)
    private readonly repo: IJourneyRepository,
    private readonly mapper: JourneyMapper,
    private readonly objectCache: JourneysObjectCacheService,
    private readonly computeJourney: ComputeJourneyUseCase,
  ) {
    super();
  }

  protected async run(caseId: string): Promise<JourneyDto> {
    let journey = await this.objectCache.get(caseId);
    if (!journey) {
      journey = await this.repo.findByCaseId(caseId);
      if (journey) {
        await this.objectCache.set(caseId, journey);
      }
    }
    if (!journey) {
      journey = await this.computeJourney.execute(caseId);
    }
    return this.mapper.toDto(journey);
  }
}
