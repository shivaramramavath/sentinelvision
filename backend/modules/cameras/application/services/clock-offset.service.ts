import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { AppException } from '../../../../libs/core/application/exceptions/base.exception.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { CAMERA_REPOSITORY, CLOCK_ESTIMATOR } from '../../cameras.tokens.js';
import type { CameraStatus } from '../../domain/enums/camera.enums.js';
import {
  CAMERA_EVENTS,
  CameraClockOffsetSet,
} from '../../domain/events/camera.events.js';
import type { ICameraRepository } from '../../domain/interfaces/camera-repository.interface.js';
import type { IClockEstimator } from '../../domain/interfaces/clock-estimator.interface.js';
import { CamerasListCacheService } from '../../infrastructure/cache/cameras-list-cache.service.js';
import { CamerasObjectCacheService } from '../../infrastructure/cache/cameras-object-cache.service.js';
import type { CameraDto } from '../dto/camera.dto.js';
import { CameraMapper } from '../mappers/camera.mapper.js';

const CTX_CAMERAS_KEY = 'ctx:cameras';

@Injectable()
export class ClockOffsetService {
  constructor(
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    @Inject(CLOCK_ESTIMATOR)
    private readonly estimator: IClockEstimator,
    private readonly mapper: CameraMapper,
    private readonly objectCache: CamerasObjectCacheService,
    private readonly listCache: CamerasListCacheService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly events: EventEmitter2,
  ) {}

  async applyAutoSample(
    cameraId: string,
    theta: number,
    rtt: number,
  ): Promise<CameraDto> {
    const camera = await this.cameraRepo.findById(cameraId);
    if (!camera || camera.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    const result = this.estimator.add(camera.clockSamples ?? [], {
      theta,
      rtt,
      at: new Date(),
    });

    if (!result.accepted) {
      return this.mapper.toDto(camera);
    }

    const updated = await this.cameraRepo.update(camera.id, {
      clockOffsetMs: result.offsetMs,
      clockSamples: result.samples,
      clockSyncedAt: new Date(),
      clockOffsetSource: 'auto',
    });

    const target = updated ?? camera;
    await Promise.all([
      this.objectCache.invalidate(camera.id),
      this.listCache.invalidateAll(),
      this.syncMlContext(camera.id, target.status, target.clockOffsetMs),
    ]);

    return this.mapper.toDto(target);
  }

  async setManualOffset(
    cameraId: string,
    actorId: string,
    offsetMs: number,
    reason: string,
  ): Promise<CameraDto> {
    const camera = await this.cameraRepo.findById(cameraId);
    if (!camera || camera.deletedAt) {
      throw new AppException(
        'CAMERA_NOT_FOUND',
        'Camera not found.',
        HttpStatus.NOT_FOUND,
      );
    }

    const updated = await this.cameraRepo.update(camera.id, {
      clockOffsetMs: Math.round(offsetMs),
      clockSyncedAt: new Date(),
      clockOffsetSource: 'manual',
    });

    const target = updated ?? camera;
    await Promise.all([
      this.objectCache.invalidate(camera.id),
      this.listCache.invalidateAll(),
      this.syncMlContext(camera.id, target.status, target.clockOffsetMs),
    ]);

    this.events.emit(
      CAMERA_EVENTS.ClockOffsetSet,
      new CameraClockOffsetSet(
        camera.id,
        actorId,
        target.clockOffsetMs,
        reason.trim(),
      ),
    );

    return this.mapper.toDto(target);
  }

  private async syncMlContext(
    cameraId: string,
    status: CameraStatus,
    clockOffsetMs: number,
  ): Promise<void> {
    await this.redis.hset(
      CTX_CAMERAS_KEY,
      cameraId,
      JSON.stringify({
        id: cameraId,
        status,
        clockOffsetMs,
        updatedAt: new Date().toISOString(),
      }),
    );
  }
}
