import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import { BaseEventHandler } from '../../../../libs/core/application/events/base-event-handler.js';
import {
  QUEUE_NAMES,
  getQueueToken,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { CAMERA_REPOSITORY } from '../../../cameras/cameras.tokens.js';
import { CameraStatus } from '../../../cameras/domain/enums/camera.enums.js';
import {
  CAMERA_EVENTS,
  CameraCreated,
  CameraDeleted,
  CameraDisabled,
  CameraUpdated,
} from '../../../cameras/domain/events/camera.events.js';
import type { ICameraRepository } from '../../../cameras/domain/interfaces/camera-repository.interface.js';
import { DEVICE_REPOSITORY } from '../../../devices/devices.tokens.js';
import {
  DEVICE_EVENTS,
  DeviceRevoked,
} from '../../../devices/domain/events/device.events.js';
import {
  CONSENT_EVENTS,
  type ConsentCreated,
  type ConsentRenewed,
  type ConsentRevoked,
} from '../../../consent/domain/events/consent.events.js';
import type { IDeviceRepository } from '../../../devices/domain/interfaces/camera-device-repository.interface.js';
import type { IStreamServer } from '../../domain/interfaces/stream-server.interface.js';
import type { StreamProvisionJob } from '../../infrastructure/messaging/contracts/stream-provision.job.js';
import { STREAM_SERVER } from '../../stream.tokens.js';
import { ProvisionPathsUseCase } from '../use-cases/provision-paths.use-case.js';
import { RemovePathsUseCase } from '../use-cases/remove-paths.use-case.js';

@Injectable()
export class StreamProvisioningListener extends BaseEventHandler {
  constructor(
    private readonly provisionPaths: ProvisionPathsUseCase,
    private readonly removePaths: RemovePathsUseCase,
    @Inject(STREAM_SERVER)
    private readonly streamServer: IStreamServer,
    @Inject(CAMERA_REPOSITORY)
    private readonly cameraRepo: ICameraRepository,
    @Inject(DEVICE_REPOSITORY)
    private readonly deviceRepo: IDeviceRepository,
    @Inject(getQueueToken(QUEUE_NAMES.streamProvision))
    private readonly provisionQueue: Queue<StreamProvisionJob>,
  ) {
    super(StreamProvisioningListener.name);
  }

  @OnEvent(CAMERA_EVENTS.Created)
  async onCameraCreated(event: CameraCreated): Promise<void> {
    await this.runSafely(
      CAMERA_EVENTS.Created,
      async () => {
        await this.provisionPaths.execute({ cameraId: event.cameraId });
      },
      async () => {
        await this.enqueueRetry({
          action: 'provision',
          cameraId: event.cameraId,
        });
      },
    );
  }

  @OnEvent(CAMERA_EVENTS.Updated)
  async onCameraUpdated(event: CameraUpdated): Promise<void> {
    await this.runSafely(
      CAMERA_EVENTS.Updated,
      async () => {
        const camera = await this.cameraRepo.findById(event.cameraId);
        if (!camera || camera.deletedAt) {
          await this.removePaths.execute({ cameraId: event.cameraId });
          return;
        }
        if (camera.status === CameraStatus.Disabled) {
          await this.removePaths.execute({ cameraId: event.cameraId });
          return;
        }
        await this.provisionPaths.execute({ cameraId: event.cameraId });
      },
      async () => {
        await this.enqueueRetry({
          action: 'provision',
          cameraId: event.cameraId,
        });
      },
    );
  }

  @OnEvent(CAMERA_EVENTS.Disabled)
  async onCameraDisabled(event: CameraDisabled): Promise<void> {
    await this.runSafely(
      CAMERA_EVENTS.Disabled,
      async () => {
        await this.removePaths.execute({ cameraId: event.cameraId });
      },
      async () => {
        await this.enqueueRetry({
          action: 'remove',
          cameraId: event.cameraId,
        });
      },
    );
  }

  @OnEvent(CAMERA_EVENTS.Deleted)
  async onCameraDeleted(event: CameraDeleted): Promise<void> {
    await this.runSafely(
      CAMERA_EVENTS.Deleted,
      async () => {
        await this.removePaths.execute({ cameraId: event.cameraId });
      },
      async () => {
        await this.enqueueRetry({
          action: 'remove',
          cameraId: event.cameraId,
        });
      },
    );
  }

  @OnEvent(DEVICE_EVENTS.Revoked)
  async onDeviceRevoked(event: DeviceRevoked): Promise<void> {
    await this.runSafely(DEVICE_EVENTS.Revoked, async () => {
      const device = await this.deviceRepo.findById(event.deviceId);
      const cameraId = device?.cameraId;
      if (!cameraId) return;

      await this.streamServer.kickPublisher(`cam_${cameraId}`);
      await this.removePaths.execute({ cameraId });
    });
  }

  @OnEvent(CONSENT_EVENTS.Created)
  async onConsentCreated(event: ConsentCreated): Promise<void> {
    await this.runSafely(
      CONSENT_EVENTS.Created,
      async () => {
        await this.provisionPaths.execute({ cameraId: event.cameraId });
      },
      async () => {
        await this.enqueueRetry({
          action: 'provision',
          cameraId: event.cameraId,
        });
      },
    );
  }

  @OnEvent(CONSENT_EVENTS.Renewed)
  async onConsentRenewed(event: ConsentRenewed): Promise<void> {
    await this.runSafely(
      CONSENT_EVENTS.Renewed,
      async () => {
        await this.provisionPaths.execute({ cameraId: event.cameraId });
      },
      async () => {
        await this.enqueueRetry({
          action: 'provision',
          cameraId: event.cameraId,
        });
      },
    );
  }

  @OnEvent(CONSENT_EVENTS.Revoked)
  async onConsentRevoked(event: ConsentRevoked): Promise<void> {
    await this.runSafely(CONSENT_EVENTS.Revoked, async () => {
      await this.streamServer.disableAiPath(event.cameraId);
    });
  }

  private async enqueueRetry(job: StreamProvisionJob): Promise<void> {
    await this.provisionQueue.add(`stream-${job.action}`, job, {
      attempts: 5,
      backoff: { type: 'exponential', delay: 2_000 },
      removeOnComplete: true,
      removeOnFail: 100,
    });
    this.logger.warn(
      `Enqueued stream ${job.action} retry for camera ${job.cameraId}`,
    );
  }
}
