export const DOMAIN_EVENT_BUS = Symbol('DOMAIN_EVENT_BUS');
export const EVENT_PUBLISHER = Symbol('EVENT_PUBLISHER');
export const REALTIME_PUBLISHER = Symbol('REALTIME_PUBLISHER');

export interface EventEnvelope<TPayload = Record<string, unknown>> {
  eventId: string;
  schemaVersion: number;
  ts: string;
  requestId: string;
  eventName: string;
  payload: TPayload;
}

export interface IDomainEventBus {
  emit(eventName: string, envelope: EventEnvelope): Promise<void> | void;
}

export interface IEventPublisher {
  publishKafka(
    topic: string,
    key: string,
    envelope: EventEnvelope,
  ): Promise<void>;
}

export interface IRealtimePublisher {
  publishRealtime(
    room: string,
    event: string,
    envelope: EventEnvelope,
  ): Promise<void>;
}
