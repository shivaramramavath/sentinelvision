export const CONSENT_EVENTS = {
  Created: 'consent.created',
  Renewed: 'consent.renewed',
  Revoked: 'consent.revoked',
  Expiring: 'consent.expiring',
} as const;

export class ConsentCreated {
  readonly occurredAt: Date;

  constructor(
    public readonly consentId: string,
    public readonly cameraId: string,
    public readonly actorId: string,
    public readonly authorisationRef: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class ConsentRenewed {
  readonly occurredAt: Date;

  constructor(
    public readonly consentId: string,
    public readonly cameraId: string,
    public readonly actorId: string,
    public readonly validTo: Date,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class ConsentRevoked {
  readonly occurredAt: Date;

  constructor(
    public readonly consentId: string,
    public readonly cameraId: string,
    public readonly actorId: string,
    public readonly reason?: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class ConsentExpiring {
  readonly occurredAt: Date;

  constructor(
    public readonly consentId: string,
    public readonly cameraId: string,
    public readonly validTo: Date,
    public readonly daysRemaining: number,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}
