import { Inject, Injectable } from '@nestjs/common';
import { BaseScheduledJob } from '../../../../libs/infrastructure/messaging/cron/base-scheduled.job.js';
import {
  LOCK_SERVICE,
  type ILock,
} from '../../../../libs/infrastructure/redis/lock.interface.js';
import type { IStreamServer } from '../../../stream/domain/interfaces/stream-server.interface.js';
import { STREAM_SERVER } from '../../../stream/stream.tokens.js';
import { CAMERA_REPOSITORY } from '../../cameras.tokens.js';
import { CameraStatus, CameraType } from '../../domain/enums/camera.enums.js';
import type { ICameraRepository } from '../../domain/interfaces/camera-repository.interface.js';
import { HeartbeatService } from '../../application/services/heartbeat.service.js';

@Injectable()
export class CctvPollerJob extends BaseScheduledJob {
  constructor(
    @Inject(LOCK_SERVICE) lock: ILock,
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    @Inject(STREAM_SERVER)
    private readonly streamServer: IStreamServer,
    private readonly heartbeatService: HeartbeatService,
  ) {
    super(CctvPollerJob.name, lock, 'lock:cctv-poller', 15_000, 14_000);
  }

  protected async run(): Promise<void> {
    const cameras = await this.cameraRepo.find({
      type: CameraType.Cctv,
      status: { $ne: CameraStatus.Disabled } as unknown as CameraStatus,
    });

    await Promise.all(
      cameras.map(async (cam) => {
        try {
          const status = await this.streamServer.getPathStatus(`cam_${cam.id}`);
          if (status.ready) {
            await this.heartbeatService.record(cam.id);
          }
        } catch {
          // MediaMTX may be temporarily unreachable; offline sweeper handles expiry.
        }
      }),
    );
  }
}
