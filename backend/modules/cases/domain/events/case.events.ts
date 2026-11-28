import type { CasePriority, CaseStatus } from '../enums/case.enums.js';

export const CASE_EVENTS = {
  Created: 'cases.created',
  Updated: 'cases.updated',
  Activated: 'cases.activated',
  StatusChanged: 'cases.status_changed',
  Closed: 'cases.closed',
  Deleted: 'cases.deleted',
  ReporterViewed: 'cases.reporter_viewed',
} as const;

export class CaseCreated {
  readonly occurredAt: Date;

  constructor(
    public readonly caseId: string,
    public readonly caseNumber: string,
    public readonly actorId: string,
    public readonly priority: CasePriority,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CaseUpdated {
  readonly occurredAt: Date;

  constructor(
    public readonly caseId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CaseActivated {
  readonly occurredAt: Date;

  constructor(
    public readonly caseId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CaseStatusChanged {
  readonly occurredAt: Date;

  constructor(
    public readonly caseId: string,
    public readonly actorId: string,
    public readonly from: CaseStatus,
    public readonly to: CaseStatus,
    public readonly reason: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CaseClosed {
  readonly occurredAt: Date;

  constructor(
    public readonly caseId: string,
    public readonly actorId: string,
    public readonly reason: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CaseDeleted {
  readonly occurredAt: Date;

  constructor(
    public readonly caseId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class CaseReporterViewed {
  readonly occurredAt: Date;

  constructor(
    public readonly caseId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}
