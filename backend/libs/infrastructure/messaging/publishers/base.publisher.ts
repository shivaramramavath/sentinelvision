import crypto from 'node:crypto';
import { RequestContext } from '../../../common/context/request-context.js';
import type { TxContext } from '../../database/transactions/unit-of-work.interface.js';
import type { IOutbox } from '../outbox/outbox.entity.js';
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
    protected readonly outbox?: IOutbox,
  ) {}

  protected abstract validate(event: TEvent): void;
  protected abstract toPayload(event: TEvent): Record<string, unknown>;
  protected abstract channels(event: TEvent): PublishChannels;

  async publish(event: TEvent, tx?: TxContext): Promise<EventEnvelope> {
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

    if (this.outbox) {
      if (targets.domain !== false) {
        await this.outbox.add(
          {
            messageId: `${envelope.eventId}:domain`,
            type: 'domain.event',
            destination: this.eventName,
            payload: envelope as unknown as Record<string, unknown>,
          },
          tx,
        );
      }
      if (targets.kafka) {
        await this.outbox.add(
          {
            messageId: `${envelope.eventId}:kafka`,
            type: 'kafka.event',
            destination: targets.kafka.topic,
            payload: { ...envelope, key: targets.kafka.key },
          },
          tx,
        );
      }
      return envelope;
    }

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
