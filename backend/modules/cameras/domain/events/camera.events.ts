import type { CameraStatus, CameraType } from '../enums/camera.enums.js';

export const CAMERA_EVENTS = {
  Created: 'cameras.created',
  Updated: 'cameras.updated',
  Disabled: 'cameras.disabled',
  Deleted: 'cameras.deleted',
  RtspRevealed: 'cameras.rtsp_revealed',
  StatusChanged: 'cameras.status_changed',
  ClockOffsetSet: 'cameras.clock_offset_set',
} as const;

export class CameraCreated {
  readonly occurredAt: Date;

  constructor(
    public readonly cameraId: string,
    public readonly actorId: string,
    public readonly type: CameraType,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CameraUpdated {
  readonly occurredAt: Date;

  constructor(
    public readonly cameraId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CameraDisabled {
  readonly occurredAt: Date;

  constructor(
    public readonly cameraId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CameraDeleted {
  readonly occurredAt: Date;

  constructor(
    public readonly cameraId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CameraRtspRevealed {
  readonly occurredAt: Date;

  constructor(
    public readonly cameraId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CameraStatusChanged {
  readonly occurredAt: Date;

  constructor(
    public readonly cameraId: string,
    public readonly from: CameraStatus,
    public readonly to: CameraStatus,
    public readonly at: string = new Date().toISOString(),
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CameraClockOffsetSet {
  readonly occurredAt: Date;

  constructor(
    public readonly cameraId: string,
    public readonly actorId: string,
    public readonly offsetMs: number,
    public readonly reason: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}
