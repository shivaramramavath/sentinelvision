import { Inject, Injectable, Optional } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  getQueueToken,
  QUEUE_NAMES,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import {
  CANDIDATE_CREATED_EVENT,
  type CandidateCreatedEvent,
} from '../../../candidates/domain/events/candidate-created.event.js';
import type { SightingEntity } from '../../domain/entities/sighting.entity.js';
import {
  SIGHTING_CHANGED_EVENT,
  type SightingChangedEvent,
} from '../../domain/events/sighting-changed.event.js';
import { SIGHTING_IMAGE_SERVICE } from '../../sightings.tokens.js';
import { DwellMergeService } from '../services/dwell-merge.service.js';
import { SightingService } from '../services/sighting.service.js';

export interface ISightingImageService {
  storeBestImagesForSighting(input: {
    sightingId: string;
    caseId: string;
    eventId: string;
    storeFace: boolean;
    storeBody: boolean;
    storeContext: boolean;
    faceQuality?: number;
    bodyQuality?: number;
  }): Promise<void>;
  deleteImagesForSighting(sightingId: string): Promise<void>;
}

@Injectable()
export class MergeIntoSightingUseCase extends BaseUseCase<
  CandidateCreatedEvent,
  SightingEntity
> {
  protected readonly useCaseName = 'MergeIntoSightingUseCase';

  constructor(
    private readonly dwellMerge: DwellMergeService,
    private readonly sightingService: SightingService,
    private readonly events: EventEmitter2,
    @Optional()
    @Inject(SIGHTING_IMAGE_SERVICE)
    private readonly imageService?: ISightingImageService,
    @Optional()
    @Inject(getQueueToken(QUEUE_NAMES.trailSync))
    private readonly trailQueue?: Queue,
  ) {
    super();
  }

  @OnEvent(CANDIDATE_CREATED_EVENT)
  async onCandidateCreated(event: CandidateCreatedEvent): Promise<void> {
    await this.execute(event);
  }

  protected async run(event: CandidateCreatedEvent): Promise<SightingEntity> {
    const location = await this.sightingService.resolveLocationSnapshot(
      event.cameraId,
      event.location,
    );

    const quality = (event.verification?.quality ?? {}) as Record<
      string,
      number
    >;
    const faceQuality =
      typeof quality.face === 'number' ? quality.face : event.probability;
    const bodyQuality =
      typeof quality.body === 'number' ? quality.body : event.probability;

    const result = await this.dwellMerge.mergeOrCreate({
      candidateId: event.candidateId,
      caseId: event.caseId,
      cameraId: event.cameraId,
      tsUtc: new Date(event.tsUtc),
      location,
      probability: event.probability,
      band: event.band,
      faceQuality,
      bodyQuality,
    });

    if (
      this.imageService &&
      (!result.merged || result.faceImproved || result.bodyImproved)
    ) {
      await this.imageService.storeBestImagesForSighting({
        sightingId: result.sighting.id,
        caseId: event.caseId,
        eventId: event.eventId,
        storeFace: !result.merged || result.faceImproved,
        storeBody: !result.merged || result.bodyImproved,
        storeContext: !result.merged,
        faceQuality,
        bodyQuality,
      });
    }

    const changed: SightingChangedEvent = {
      sightingId: result.sighting.id,
      caseId: result.sighting.caseId,
      cameraId: result.sighting.cameraId,
      action: result.merged ? 'merged' : 'created',
      status: result.sighting.status,
      cropsImproved: result.faceImproved || result.bodyImproved,
    };
    this.events.emit(SIGHTING_CHANGED_EVENT, changed);

    if (
      this.trailQueue &&
      (!result.merged || result.faceImproved || result.bodyImproved)
    ) {
      await this.trailQueue.add(
        'upsert',
        {
          action: 'upsert',
          sightingId: result.sighting.id,
          caseId: result.sighting.caseId,
          cameraId: result.sighting.cameraId,
          ts: result.sighting.lastSeenUtc.getTime(),
        },
        { jobId: `trail-upsert-${result.sighting.id}`, removeOnComplete: true },
      );
    }

    return result.sighting;
  }
}
