export const TOPOLOGY_EVENTS = {
  EdgeUpserted: 'topology.edge.upserted',
  EdgeDeleted: 'topology.edge.deleted',
} as const;

export class TopologyEdgeUpserted {
  readonly occurredAt: Date;

  constructor(
    public readonly edgeId: string,
    public readonly actorId: string,
    public readonly fromCamera: string,
    public readonly toCamera: string,
    public readonly minTravelSec: number,
    public readonly maxTravelSec: number,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}

export class TopologyEdgeDeleted {
  readonly occurredAt: Date;

  constructor(
    public readonly edgeId: string,
    public readonly actorId: string,
  ) {
    this.occurredAt = new Date();
    Object.freeze(this);
  }
}
