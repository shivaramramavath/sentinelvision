import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import type { MatchesCandidateV1 } from '../../../../libs/common/events/event-validator.js';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  EVENT_PUBLISHER,
  type IEventPublisher,
} from '../../../../libs/infrastructure/messaging/kafka/event-publisher.interface.js';
import {
  getQueueToken,
  QUEUE_NAMES,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import { CANDIDATE_REPOSITORY } from '../../candidates.tokens.js';
import type { CandidateEntity } from '../../domain/entities/candidate.entity.js';
import {
  CANDIDATE_CREATED_EVENT,
  type CandidateCreatedEvent,
} from '../../domain/events/candidate-created.event.js';
import {
  Band,
  CandidateStatus,
  EvidenceStatus,
} from '../../domain/enums/candidate.enums.js';
import type { ICandidateIngestor } from '../../domain/interfaces/candidate-ingestor.interface.js';
import type { ICandidateRepository } from '../../domain/interfaces/candidate-repository.interface.js';
import { CandidatesListCacheService } from '../../infrastructure/cache/candidates-list-cache.service.js';
import { CandidatesObjectCacheService } from '../../infrastructure/cache/candidates-object-cache.service.js';

@Injectable()
export class IngestCandidateUseCase
  extends BaseUseCase<MatchesCandidateV1, CandidateEntity | null>
  implements ICandidateIngestor
{
  protected readonly useCaseName = 'IngestCandidateUseCase';

  constructor(
    @Inject(CANDIDATE_REPOSITORY)
    private readonly repo: ICandidateRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(EVENT_PUBLISHER) private readonly kafka: IEventPublisher,
    private readonly events: EventEmitter2,
    private readonly objectCache: CandidatesObjectCacheService,
    private readonly listCache: CandidatesListCacheService,
    @Optional()
    @Inject(getQueueToken(QUEUE_NAMES.evidence))
    private readonly evidenceQueue?: Queue,
    @Optional()
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo?: ICameraRepository,
  ) {
    super();
  }

  async ingest(msg: MatchesCandidateV1): Promise<void> {
    await this.execute(msg);
  }

  protected async run(
    msg: MatchesCandidateV1,
  ): Promise<CandidateEntity | null> {
    const existing = await this.repo.findByEventId(msg.eventId);
    if (existing) {
      return existing;
    }

    const location = await this.resolveCameraLocation(msg.cameraId);
    const tsDate = new Date(msg.ts);
    const cropKeys = this.selectBestCropKeys(msg.eventId, msg.cropKeys);

    let saved: CandidateEntity;
    try {
      saved = await this.repo.create({
        eventId: msg.eventId,
        caseId: msg.caseId,
        trackId: msg.trackId,
        cameraId: msg.cameraId,
        ts: tsDate,
        tsUtc: tsDate,
        location,
        scores: msg.scores,
        probability: msg.probability,
        band: msg.band as Band,
        modalities: msg.modalities,
        status: CandidateStatus.Pending,
        evidenceStatus: EvidenceStatus.Pending,
        modelVersion: msg.modelVersion,
        explanation: msg.explanation ?? {},
        cropKeys,
        verification: msg.verification ?? null,
        sightingId: null,
      });
    } catch (err: unknown) {
      const code = (err as { code?: number })?.code;
      if (code === 11000) {
        return this.repo.findByEventId(msg.eventId);
      }
      throw err;
    }

    await this.redis
      .set(
        `lastsighting:${msg.caseId}`,
        JSON.stringify({
          cameraId: msg.cameraId,
          ts: msg.ts,
          candidateId: saved.id,
        }),
        'EX',
        604_800,
      )
      .catch((err: unknown) => {
        const message = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Failed updating lastsighting:${msg.caseId}: ${message}`,
        );
      });

    await Promise.all([
      this.objectCache.set(saved.id, saved),
      this.listCache.invalidateAll(),
    ]);

    const createdEvent: CandidateCreatedEvent = {
      candidateId: saved.id,
      eventId: saved.eventId,
      caseId: saved.caseId,
      cameraId: saved.cameraId,
      trackId: saved.trackId,
      tsUtc: saved.tsUtc.toISOString(),
      probability: saved.probability,
      band: saved.band,
      modalities: saved.modalities,
      location: saved.location,
      verification: saved.verification,
    };
    this.events.emit(CANDIDATE_CREATED_EVENT, createdEvent);

    await this.kafka.publish('candidates.emitted', saved.caseId, {
      schemaVersion: 1,
      eventId: randomUUID(),
      ts: Date.now(),
      candidateId: saved.id,
      caseId: saved.caseId,
      cameraId: saved.cameraId,
      trackId: saved.trackId,
      decision: 'NEEDS_HUMAN',
      probability: saved.probability,
    });

    if (this.evidenceQueue) {
      await this.evidenceQueue.add(
        'store',
        {
          candidateId: saved.id,
          eventId: saved.eventId,
          caseId: saved.caseId,
          cropKeys,
        },
        {
          jobId: `evidence-${saved.eventId}`,
          removeOnComplete: true,
        },
      );
    }

    return saved;
  }

  private async resolveCameraLocation(
    cameraId: string,
  ): Promise<{ lat: number; lng: number } | null> {
    try {
      const cached = await this.redis.get(`camloc:${cameraId}`);
      if (cached) {
        const parsed = JSON.parse(cached) as { lat?: number; lng?: number };
        if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
          return { lat: parsed.lat, lng: parsed.lng };
        }
      }
      if (this.cameraRepo) {
        const cam = await this.cameraRepo.findById(cameraId);
        if (cam && typeof cam.lat === 'number' && typeof cam.lng === 'number') {
          return { lat: cam.lat, lng: cam.lng };
        }
      }
    } catch {
      // Location snapshot is best-effort
    }
    return null;
  }

  private selectBestCropKeys(eventId: string, cropKeys?: string[]): string[] {
    if (!cropKeys || cropKeys.length === 0) {
      return [
        `cand:${eventId}:face`,
        `cand:${eventId}:body`,
        `cand:${eventId}:context`,
      ];
    }
    const bestFace = cropKeys.find((k) => k.includes(':face'));
    const bestBody = cropKeys.find((k) => k.includes(':body'));
    const context = cropKeys.find((k) => k.includes(':context'));
    const selected = [bestFace, bestBody, context].filter((k): k is string =>
      Boolean(k),
    );
    return selected.length > 0 ? selected : cropKeys.slice(0, 3);
  }
}
