import { BaseEntity } from '../../../../libs/core/domain/entities/base.entity.js';
import type { CameraStatus, CameraType } from '../enums/camera.enums.js';

export interface CameraStreamPaths {
  ingest: string;
  preview: string;
  ai: string;
}

export interface ClockSample {
  theta: number;
  rtt: number;
  at: Date;
}

export type ClockOffsetSource = 'auto' | 'manual';

export interface CameraProps {
  id: string;
  type: CameraType;
  name: string;
  description?: string;
  lat: number;
  lng: number;
  heading: number;
  fovDeg: number;
  rangeM: number;
  rtspUrlEncrypted?: string;
  deviceId?: string;
  streamPaths?: CameraStreamPaths;
  clockOffsetMs: number;
  clockSamples?: ClockSample[];
  clockSyncedAt?: Date;
  clockOffsetSource?: ClockOffsetSource;
  status: CameraStatus;
  autoVerifyEnabled?: boolean;
  lastHeartbeatAt?: Date;
  createdBy: string;
  deletedAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export class CameraEntity extends BaseEntity {
  type: CameraType;
  name: string;
  description?: string;
  lat: number;
  lng: number;
  heading: number;
  fovDeg: number;
  rangeM: number;
  rtspUrlEncrypted?: string;
  deviceId?: string;
  streamPaths?: CameraStreamPaths;
  clockOffsetMs: number;
  clockSamples?: ClockSample[];
  clockSyncedAt?: Date;
  clockOffsetSource?: ClockOffsetSource;
  status: CameraStatus;
  autoVerifyEnabled?: boolean;
  lastHeartbeatAt?: Date;
  createdBy: string;
  deletedAt: Date | null;

  constructor(props: CameraProps) {
    super({
      id: props.id,
      createdAt: props.createdAt ?? new Date(),
      updatedAt: props.updatedAt ?? new Date(),
      deletedAt: props.deletedAt,
    });
    this.type = props.type;
    this.name = props.name;
    this.description = props.description;
    this.lat = props.lat;
    this.lng = props.lng;
    this.heading = props.heading;
    this.fovDeg = props.fovDeg;
    this.rangeM = props.rangeM;
    this.rtspUrlEncrypted = props.rtspUrlEncrypted;
    this.deviceId = props.deviceId;
    this.streamPaths = props.streamPaths;
    this.clockOffsetMs = props.clockOffsetMs;
    this.clockSamples = props.clockSamples;
    this.clockSyncedAt = props.clockSyncedAt;
    this.clockOffsetSource = props.clockOffsetSource;
    this.status = props.status;
    this.autoVerifyEnabled = props.autoVerifyEnabled ?? true;
    this.lastHeartbeatAt = props.lastHeartbeatAt;
    this.createdBy = props.createdBy;
    this.deletedAt = props.deletedAt;
  }
}
