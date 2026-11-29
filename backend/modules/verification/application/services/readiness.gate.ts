import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { CONSENT_RECORD_REPOSITORY } from '../../../consent/consent.tokens.js';
import type { IConsentRecordRepository } from '../../../consent/domain/interfaces/consent-record-repository.interface.js';
import type { IModelVersionRepository } from '../../../models/domain/interfaces/model-version-repository.interface.js';
import { MODEL_VERSION_REPOSITORY } from '../../../models/models.tokens.js';
import type {
  IAutoPauseService,
  IReadinessGate,
  ReadinessCheckInput,
} from '../../domain/interfaces/verification-policy.interface.js';
import { AUTO_PAUSE_SERVICE } from '../../verification.tokens.js';
import { ReasonCode } from '../policy/reason-codes.js';

const MAX_ARTIFACT_AGE_MS = 90 * 24 * 3600 * 1000;
const TARGET_PRECISION_LOWER_BOUND = 0.9;

@Injectable()
export class ReadinessGate implements IReadinessGate {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(AUTO_PAUSE_SERVICE) private readonly autoPause: IAutoPauseService,
    @Optional()
    @Inject(MODEL_VERSION_REPOSITORY)
    private readonly modelRepo?: IModelVersionRepository,
    @Optional()
    @Inject(CONSENT_RECORD_REPOSITORY)
    private readonly consentRepo?: IConsentRecordRepository,
  ) {}

  async check(
    input?: ReadinessCheckInput,
  ): Promise<{ ready: boolean; reason?: string }> {
    const pauseState = await this.autoPause.getState();
    if (pauseState.paused) {
      return {
        ready: false,
        reason: pauseState.reason ?? ReasonCode.AUTO_PAUSED,
      };
    }

    const driftAlert = await this.redis.get('drift:alert').catch(() => null);
    if (driftAlert === '1' || driftAlert === 'true') {
      return { ready: false, reason: ReasonCode.DRIFT_ALERT };
    }

    // Phase 51b provides drift:monitoring:active. Until then, stay safely paused.
    const driftSignal = await this.redis
      .get('drift:monitoring:active')
      .catch(() => null);
    if (driftSignal !== '1' && driftSignal !== 'true') {
      return { ready: false, reason: 'DRIFT_MONITORING_UNAVAILABLE' };
    }

    if (input?.cameraWarmingUp) {
      return { ready: false, reason: ReasonCode.CAMERA_WARMING_UP };
    }

    if (this.modelRepo) {
      const active = await this.modelRepo
        .findActiveByName('fusion')
        .catch(() => null);
      if (!active) {
        return { ready: false, reason: 'NO_ACTIVE_FUSION_MODEL' };
      }
      const metrics = (active.metrics ?? {}) as Record<string, unknown>;
      const plb =
        typeof metrics.precisionLowerBound === 'number'
          ? metrics.precisionLowerBound
          : 0;
      if (plb < TARGET_PRECISION_LOWER_BOUND) {
        return { ready: false, reason: 'PRECISION_BELOW_TARGET' };
      }
      const ageMs = Date.now() - active.createdAt.getTime();
      if (ageMs > MAX_ARTIFACT_AGE_MS) {
        return { ready: false, reason: 'MODEL_ARTIFACT_STALE' };
      }
    } else {
      return { ready: false, reason: 'NO_ACTIVE_FUSION_MODEL' };
    }

    if (input?.cameraId && this.consentRepo) {
      const consent = await this.consentRepo
        .findLatestByCameraId(input.cameraId)
        .catch(() => null);
      if (!consent || consent.revokedAt) {
        return { ready: false, reason: 'CONSENT_INVALID' };
      }
    }

    return { ready: true };
  }
}
