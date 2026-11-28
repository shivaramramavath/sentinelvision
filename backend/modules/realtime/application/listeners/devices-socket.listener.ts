import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  type IRealtimePublisher,
  REALTIME_EVENTS,
  REALTIME_PUBLISHER,
} from '../../../../libs/infrastructure/websocket/index.js';
import {
  DEVICE_EVENTS,
  DeviceApproved,
  DevicePending,
  DeviceRejected,
  DeviceRevoked,
} from '../../../devices/domain/events/device.events.js';
import { Role } from '../../../users/domain/enums/user.enums.js';

@Injectable()
export class DevicesSocketListener {
  constructor(
    @Inject(REALTIME_PUBLISHER)
    private readonly publisher: IRealtimePublisher,
  ) {}

  @OnEvent(DEVICE_EVENTS.Pending)
  async onDevicePending(event: DevicePending): Promise<void> {
    await this.publisher.emitToRole(
      Role.SuperAdmin,
      REALTIME_EVENTS.DevicePending,
      {
        deviceId: event.deviceId,
        ownerId: event.ownerId,
        status: 'pending',
        timestamp: event.occurredAt.toISOString(),
      },
    );
  }

  @OnEvent(DEVICE_EVENTS.Approved)
  async onDeviceApproved(event: DeviceApproved): Promise<void> {
    const payload = {
      deviceId: event.deviceId,
      ownerId: event.ownerId,
      status: 'approved',
      cameraId: event.cameraId,
      actorId: event.actorId,
      timestamp: event.occurredAt.toISOString(),
    };

    await Promise.all([
      this.publisher.emitToUser(
        event.ownerId,
        REALTIME_EVENTS.DeviceUpdated,
        payload,
      ),
      this.publisher.emitToRole(
        Role.SuperAdmin,
        REALTIME_EVENTS.DeviceUpdated,
        payload,
      ),
    ]);
  }

  @OnEvent(DEVICE_EVENTS.Rejected)
  async onDeviceRejected(event: DeviceRejected): Promise<void> {
    const payload = {
      deviceId: event.deviceId,
      ownerId: event.ownerId,
      status: 'rejected',
      actorId: event.actorId,
      timestamp: event.occurredAt.toISOString(),
    };

    await Promise.all([
      this.publisher.emitToUser(
        event.ownerId,
        REALTIME_EVENTS.DeviceUpdated,
        payload,
      ),
      this.publisher.emitToRole(
        Role.SuperAdmin,
        REALTIME_EVENTS.DeviceUpdated,
        payload,
      ),
    ]);
  }

  @OnEvent(DEVICE_EVENTS.Revoked)
  async onDeviceRevoked(event: DeviceRevoked): Promise<void> {
    const payload = {
      deviceId: event.deviceId,
      ownerId: event.ownerId,
      status: 'revoked',
      actorId: event.actorId,
      timestamp: event.occurredAt.toISOString(),
    };

    await Promise.all([
      this.publisher.emitToUser(
        event.ownerId,
        REALTIME_EVENTS.DeviceUpdated,
        payload,
      ),
      this.publisher.emitToRole(
        Role.SuperAdmin,
        REALTIME_EVENTS.DeviceUpdated,
        payload,
      ),
    ]);
  }
}
