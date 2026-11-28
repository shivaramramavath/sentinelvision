export const DEVICE_EVENTS = {
  Pending: 'devices.pending',
  Approved: 'devices.approved',
  Rejected: 'devices.rejected',
  Revoked: 'devices.revoked',
} as const;

export class DevicePending {
  readonly occurredAt: Date;

  constructor(
    public readonly deviceId: string,
    public readonly ownerId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class DeviceApproved {
  readonly occurredAt: Date;

  constructor(
    public readonly deviceId: string,
    public readonly ownerId: string,
    public readonly actorId: string,
    public readonly cameraId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class DeviceRejected {
  readonly occurredAt: Date;

  constructor(
    public readonly deviceId: string,
    public readonly ownerId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class DeviceRevoked {
  readonly occurredAt: Date;

  constructor(
    public readonly deviceId: string,
    public readonly ownerId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}
