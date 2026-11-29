import { Inject, Injectable, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type { SightingEntity } from '../../../sightings/domain/entities/sighting.entity.js';
import { SightingStatus } from '../../../sightings/domain/enums/sighting.enums.js';
import {
  SIGHTING_CHANGED_EVENT,
  type SightingChangedEvent,
} from '../../../sightings/domain/events/sighting-changed.event.js';
import type { ISightingRepository } from '../../../sightings/domain/interfaces/sighting-repository.interface.js';
import { SIGHTING_REPOSITORY } from '../../../sightings/sightings.tokens.js';
import type { IVerificationSettingsRepository } from '../../domain/interfaces/verification-settings-repository.interface.js';
import { VerificationPublisher } from '../../infrastructure/messaging/publishers/verification.publisher.js';
import { VERIFICATION_SETTINGS_REPOSITORY } from '../../verification.tokens.js';
import { ReasonCode } from '../policy/reason-codes.js';

export interface ReevaluateTrailInput {
  caseId: string;
  anchorSightingId: string;
  anchorTsUtc?: Date;
}

const MAX_PLAUSIBLE_SPEED_MPS = 3.0;
const DEBOUNCE_TTL_SEC = 5;

function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const r = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

@Injectable()
export class ReevaluateTrailUseCase extends BaseUseCase<
  ReevaluateTrailInput,
  { demotedCount: number; emitted: boolean }
> {
  protected readonly useCaseName = 'ReevaluateTrailUseCase';

  constructor(
    @Inject(SIGHTING_REPOSITORY)
    private readonly sightingRepo: ISightingRepository,
    @Inject(VERIFICATION_SETTINGS_REPOSITORY)
    private readonly settingsRepo: IVerificationSettingsRepository,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Optional() private readonly publisher?: VerificationPublisher,
  ) {
    super();
  }

  @OnEvent(SIGHTING_CHANGED_EVENT)
  async onSightingChanged(event: SightingChangedEvent): Promise<void> {
    await this.execute({
      caseId: event.caseId,
      anchorSightingId: event.sightingId,
    });
  }

  protected async run(
    input: ReevaluateTrailInput,
  ): Promise<{ demotedCount: number; emitted: boolean }> {
    const [settings, sightings] = await Promise.all([
      this.settingsRepo.getSingleton(),
      this.sightingRepo.findByCaseId(input.caseId),
    ]);

    const anchor = sightings.find((s) => s.id === input.anchorSightingId);
    if (!anchor) {
      return { demotedCount: 0, emitted: false };
    }

    const gapMs = settings.segmentGapHours * 3600 * 1000;
    const anchorTs = (input.anchorTsUtc ?? anchor.firstSeenUtc).getTime();

    const neighbours = sightings.filter(
      (s) =>
        s.id !== anchor.id &&
        Math.abs(s.firstSeenUtc.getTime() - anchorTs) <= gapMs,
    );

    let demotedCount = 0;
    for (const neighbour of neighbours) {
      if (
        neighbour.status === SightingStatus.MlVerified &&
        this.contradicts(anchor, neighbour)
      ) {
        const existingReasons = neighbour.decision?.reasons ?? [];
        const reasons = Array.from(
          new Set([...existingReasons, ReasonCode.CONFLICTING_SIGHTING]),
        );
        await this.sightingRepo.recordDecision(
          neighbour.id,
          SightingStatus.Unverified,
          {
            method: neighbour.decision?.method ?? 'auto',
            reasons,
            modelVersion: neighbour.decision?.modelVersion ?? 'unknown',
            policyVersion: neighbour.decision?.policyVersion ?? '1.0.0',
            thresholds: neighbour.decision?.thresholds ?? {
              ...settings.thresholds,
            },
            scores: neighbour.decision?.scores ?? {},
            decidedAt: new Date().toISOString(),
          },
        );
        demotedCount += 1;
      }
    }

    const debounceKey = `verif:trail-debounce:${input.caseId}`;
    const claimed = await this.redis.set(
      debounceKey,
      '1',
      'EX',
      DEBOUNCE_TTL_SEC,
      'NX',
    );
    let emitted = false;
    if (claimed === 'OK' && this.publisher) {
      await this.publisher.publish({
        caseId: input.caseId,
        sightingId: input.anchorSightingId,
        demotedCount,
        ts: new Date().toISOString(),
      });
      emitted = true;
    }

    return { demotedCount, emitted };
  }

  private contradicts(a: SightingEntity, b: SightingEntity): boolean {
    if (a.cameraId === b.cameraId) return false;
    const dist = haversineMeters(
      a.location.lat,
      a.location.lng,
      b.location.lat,
      b.location.lng,
    );
    if (dist <= 50) return false;
    const dtSec = Math.max(
      0.1,
      Math.abs(a.firstSeenUtc.getTime() - b.firstSeenUtc.getTime()) / 1000,
    );
    return dist / dtSec > MAX_PLAUSIBLE_SPEED_MPS;
  }
}
