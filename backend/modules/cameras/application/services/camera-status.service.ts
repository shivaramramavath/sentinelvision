import { Inject, Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { CAMERA_REPOSITORY } from '../../cameras.tokens.js';
import { CameraStatus } from '../../domain/enums/camera.enums.js';
import {
  CAMERA_EVENTS,
  CameraStatusChanged,
} from '../../domain/events/camera.events.js';
import type { ICameraRepository } from '../../domain/interfaces/camera-repository.interface.js';
import type { CameraStatusChange } from '../../domain/interfaces/heartbeat.interface.js';
import { CamerasListCacheService } from '../../infrastructure/cache/cameras-list-cache.service.js';
import { CamerasObjectCacheService } from '../../infrastructure/cache/cameras-object-cache.service.js';

const CTX_CAMERAS_KEY = 'ctx:cameras';

@Injectable()
export class CameraStatusService {
  private readonly logger = new Logger(CameraStatusService.name);

  constructor(
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    private readonly objectCache: CamerasObjectCacheService,
    private readonly listCache: CamerasListCacheService,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
    private readonly events: EventEmitter2,
  ) {}

  async apply(
    cameraId: string,
    isUp: boolean,
  ): Promise<CameraStatusChange | null> {
    const camera = await this.cameraRepo.findById(cameraId);
    if (
      !camera ||
      camera.deletedAt ||
      camera.status === CameraStatus.Disabled
    ) {
      return null;
    }

    const nextStatus = isUp ? CameraStatus.Online : CameraStatus.Offline;
    if (camera.status === nextStatus) {
      await this.syncMlContext(camera.id, nextStatus, camera.clockOffsetMs);
      return null;
    }

    const from = camera.status;
    await this.cameraRepo.update(camera.id, { status: nextStatus });
    await Promise.all([
      this.objectCache.invalidate(camera.id),
      this.listCache.invalidateAll(),
      this.syncMlContext(camera.id, nextStatus, camera.clockOffsetMs),
    ]);

    const at = new Date().toISOString();
    this.events.emit(
      CAMERA_EVENTS.StatusChanged,
      new CameraStatusChanged(camera.id, from, nextStatus, at),
    );
    this.logger.log(
      `Camera ${camera.id} transitioned ${from} -> ${nextStatus}`,
    );

    return {
      cameraId: camera.id,
      from,
      to: nextStatus,
      at,
    };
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
