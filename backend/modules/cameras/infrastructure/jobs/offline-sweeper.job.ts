import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { BaseScheduledJob } from '../../../../libs/infrastructure/messaging/cron/base-scheduled.job.js';
import {
  LOCK_SERVICE,
  type ILock,
} from '../../../../libs/infrastructure/redis/lock.interface.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import { CAMERA_REPOSITORY } from '../../cameras.tokens.js';
import { CameraStatus } from '../../domain/enums/camera.enums.js';
import type { ICameraRepository } from '../../domain/interfaces/camera-repository.interface.js';
import { CameraStatusService } from '../../application/services/camera-status.service.js';
import { heartbeatKey } from '../../application/services/heartbeat.service.js';

@Injectable()
export class OfflineSweeperJob extends BaseScheduledJob {
  constructor(
    @Inject(LOCK_SERVICE) lock: ILock,
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    @Inject(REDIS_CLIENT)
    private readonly redis: Redis,
    private readonly statusService: CameraStatusService,
  ) {
    super(OfflineSweeperJob.name, lock, 'lock:offline-sweeper', 30_000, 25_000);
  }

  protected async run(): Promise<void> {
    const onlineCameras = await this.cameraRepo.findByStatus(
      CameraStatus.Online,
    );
    if (onlineCameras.length === 0) return;

    const keys = onlineCameras.map((c) => heartbeatKey(c.id));
    const values = await this.redis.mget(...keys);

    for (let i = 0; i < onlineCameras.length; i += 1) {
      if (values[i] === null) {
        await this.statusService.apply(onlineCameras[i].id, false);
      }
    }
  }
}
