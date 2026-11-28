import type { CameraStatus } from '../enums/camera.enums.js';

export interface HeartbeatMeta {
  batteryPct?: number;
  networkType?: string;
}

export interface IHeartbeatSource {
  record(cameraId: string, meta?: HeartbeatMeta): Promise<void>;
}

export interface CameraStatusChange {
  cameraId: string;
  from: CameraStatus;
  to: CameraStatus;
  at: string;
}
