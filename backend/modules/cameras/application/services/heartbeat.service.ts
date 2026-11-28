import { Inject, Injectable } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { WriteBehindBuffer } from '../../../../libs/infrastructure/messaging/write-behind.buffer.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type {
  HeartbeatMeta,
  IHeartbeatSource,
} from '../../domain/interfaces/heartbeat.interface.js';
import { CameraStatusService } from './camera-status.service.js';

export const HEARTBEAT_TTL_SEC = 45;
export const HEARTBEAT_BUFFER_NAME = 'camera:lastHeartbeat';

export function heartbeatKey(cameraId: string): string {
  return `hb:${cameraId}`;
}

@Injectable()
export class HeartbeatService implements IHeartbeatSource {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly buffer: WriteBehindBuffer,
    private readonly statusService: CameraStatusService,
  ) {}

  async record(cameraId: string, meta?: HeartbeatMeta): Promise<void> {
    const nowIso = new Date().toISOString();
    await this.redis.set(
      heartbeatKey(cameraId),
      JSON.stringify({
        at: nowIso,
        ...(meta?.batteryPct !== undefined
          ? { batteryPct: meta.batteryPct }
          : {}),
        ...(meta?.networkType !== undefined
          ? { networkType: meta.networkType }
          : {}),
      }),
      'EX',
      HEARTBEAT_TTL_SEC,
    );

    await this.buffer.setField(HEARTBEAT_BUFFER_NAME, cameraId, nowIso);
    await this.statusService.apply(cameraId, true);
  }
}
