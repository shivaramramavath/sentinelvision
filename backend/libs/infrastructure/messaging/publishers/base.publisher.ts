import crypto from 'node:crypto';
import { RequestContext } from '../../../common/context/request-context.js';
import type {
  EventEnvelope,
  IDomainEventBus,
  IEventPublisher,
  IRealtimePublisher,
} from './publisher.interface.js';

export interface PublishChannels {
  domain?: boolean;
  kafka?: { topic: string; key: string };
  realtime?: { room: string; event: string };
}

export abstract class BasePublisher<TEvent> {
  protected abstract readonly eventName: string;
  protected abstract readonly schemaVersion: number;

  protected constructor(
    protected readonly domainBus?: IDomainEventBus,
    protected readonly kafkaPublisher?: IEventPublisher,
    protected readonly realtimePublisher?: IRealtimePublisher,
  ) {}

  protected abstract validate(event: TEvent): void;
  protected abstract toPayload(event: TEvent): Record<string, unknown>;
  protected abstract channels(event: TEvent): PublishChannels;

  async publish(event: TEvent): Promise<EventEnvelope> {
    this.validate(event);

    const envelope: EventEnvelope = {
      eventId: crypto.randomUUID(),
      schemaVersion: this.schemaVersion,
      ts: new Date().toISOString(),
      requestId: RequestContext.getRequestId() ?? '',
      eventName: this.eventName,
      payload: this.toPayload(event),
    };

    const targets = this.channels(event);
    if (targets.domain !== false && this.domainBus) {
      await this.domainBus.emit(this.eventName, envelope);
    }
    if (targets.kafka && this.kafkaPublisher) {
      await this.kafkaPublisher.publishKafka(
        targets.kafka.topic,
        targets.kafka.key,
        envelope,
      );
    }
    if (targets.realtime && this.realtimePublisher) {
      await this.realtimePublisher.publishRealtime(
        targets.realtime.room,
        targets.realtime.event,
        envelope,
      );
    }

    return envelope;
  }
}
