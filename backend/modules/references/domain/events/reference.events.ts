export const REFERENCE_EVENTS = {
  Uploaded: 'references.uploaded',
  Deleted: 'references.deleted',
  Read: 'references.read',
} as const;

export class ReferenceUploaded {
  readonly occurredAt: Date;

  constructor(
    public readonly referenceId: string,
    public readonly caseId: string,
    public readonly actorId: string,
    public readonly sha256: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class ReferenceDeleted {
  readonly occurredAt: Date;

  constructor(
    public readonly referenceId: string,
    public readonly caseId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class ReferencesRead {
  readonly occurredAt: Date;

  constructor(
    public readonly caseId: string,
    public readonly actorId: string,
    public readonly count: number,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}
