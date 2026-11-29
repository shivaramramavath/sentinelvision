import { Inject, Injectable, Optional } from '@nestjs/common';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  type IRealtimePublisher,
  REALTIME_PUBLISHER,
} from '../../../../libs/infrastructure/websocket/index.js';
import { SightingStatus } from '../../../sightings/domain/enums/sighting.enums.js';
import type { ISightingImageRepository } from '../../../sightings/domain/interfaces/sighting-image-repository.interface.js';
import type { ISightingRepository } from '../../../sightings/domain/interfaces/sighting-repository.interface.js';
import {
  SIGHTING_IMAGE_REPOSITORY,
  SIGHTING_REPOSITORY,
} from '../../../sightings/sightings.tokens.js';
import type { JourneyEntity } from '../../domain/entities/journey.entity.js';
import type { IJourneyRepository } from '../../domain/interfaces/journey-repository.interface.js';
import type {
  IJourneyStrategy,
  JourneyPath,
  JourneyStep,
  SightingNode,
} from '../../domain/interfaces/journey-strategy.interface.js';
import { JourneysObjectCacheService } from '../../infrastructure/cache/journeys-object-cache.service.js';
import { JOURNEY_REPOSITORY, JOURNEY_STRATEGY } from '../../journeys.tokens.js';
import { gapAwarePlausibility } from '../services/plausibility.js';
import { ViterbiJourney } from '../services/viterbi.strategy.js';

@Injectable()
export class ComputeJourneyUseCase extends BaseUseCase<string, JourneyEntity> {
  protected readonly useCaseName = 'ComputeJourneyUseCase';

  constructor(
    @Inject(JOURNEY_REPOSITORY)
    private readonly journeyRepo: IJourneyRepository,
    @Inject(JOURNEY_STRATEGY)
    private readonly strategy: IJourneyStrategy,
    @Inject(SIGHTING_REPOSITORY)
    private readonly sightingRepo: ISightingRepository,
    private readonly objectCache: JourneysObjectCacheService,
    @Optional()
    @Inject(SIGHTING_IMAGE_REPOSITORY)
    private readonly imageRepo?: ISightingImageRepository,
    @Optional()
    @Inject(REALTIME_PUBLISHER)
    private readonly realtime?: IRealtimePublisher,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  protected async run(caseId: string): Promise<JourneyEntity> {
    const sightings = await this.sightingRepo.findByCaseId(caseId);
    const imageMap = this.imageRepo
      ? await this.imageRepo.findBySightingIds(sightings.map((s) => s.id))
      : {};

    const verifiedNodes: SightingNode[] = [];
    const tentativeSteps: JourneyStep[] = [];

    for (const s of sightings) {
      if (s.status === SightingStatus.Rejected) continue;
      const imgs = imageMap[s.id] ?? [];
      const thumb = imgs[0]
        ? `/api/v1/sightings/${s.id}/images/${imgs[0].id}/signed-url`
        : undefined;

      if (
        s.status === SightingStatus.Confirmed ||
        s.status === SightingStatus.MlVerified
      ) {
        verifiedNodes.push({
          sightingId: s.id,
          candidateId: s.candidateIds[0] ?? s.id,
          cameraId: s.cameraId,
          cameraName: s.location.cameraName || s.cameraId,
          lat: s.location.lat,
          lng: s.location.lng,
          ts: s.firstSeenUtc,
          band: s.band,
          status: s.status,
          method: s.decision?.method,
          probability: s.bestProbability,
          thumbUrl: thumb,
        });
      } else {
        // Unverified sightings never join the solid route; shown tentatively
        tentativeSteps.push({
          sightingId: s.id,
          candidateId: s.candidateIds[0] ?? s.id,
          cameraId: s.cameraId,
          cameraName: s.location.cameraName || s.cameraId,
          lat: s.location.lat,
          lng: s.location.lng,
          ts: s.firstSeenUtc,
          band: s.band,
          status: 'unverified',
          method: s.decision?.method,
          thumbUrl: thumb,
        });
      }
    }

    const edgeScore = (a: SightingNode, b: SightingNode) => {
      const plaus = gapAwarePlausibility(a, b);
      if (plaus <= 0) return 0;
      const appearance = (a.probability + b.probability) / 2;
      return appearance * plaus;
    };

    const timeZone = this.config?.SITE_TIMEZONE ?? 'UTC';
    const paths: JourneyPath[] =
      this.strategy instanceof ViterbiJourney
        ? this.strategy.compute(verifiedNodes, edgeScore, 3, {
            segmentGapHours: 6,
            timeZone,
          })
        : this.strategy.compute(verifiedNodes, edgeScore, 3);

    const best: JourneyPath = paths[0] ?? {
      score: 0,
      steps: [],
      segments: [],
    };
    const alternatives = paths.slice(1);
    const computedAt = new Date();

    const saved = await this.journeyRepo.upsertByCaseId({
      caseId,
      best,
      alternatives,
      tentative: tentativeSteps,
      computedAt,
    });

    await this.objectCache.set(caseId, saved);

    if (this.realtime) {
      await this.realtime.emitToRoom(`case:${caseId}`, 'journey.updated', {
        caseId,
        computedAt: computedAt.toISOString(),
        stepsCount: best.steps.length,
      });
    }

    return saved;
  }
}
