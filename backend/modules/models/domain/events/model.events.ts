export const MODEL_EVENTS = {
  Activated: 'models.activated',
  RolledBack: 'models.rolled_back',
} as const;

export class ModelActivatedEvent {
  readonly occurredAt = new Date();
  constructor(
    public readonly name: string,
    public readonly version: string,
    public readonly actorId: string,
  ) {
    Object.freeze(this);
  }
}

export class ModelRolledBackEvent {
  readonly occurredAt = new Date();
  constructor(
    public readonly name: string,
    public readonly restoredVersion: string,
    public readonly actorId: string,
  ) {
    Object.freeze(this);
  }
}
