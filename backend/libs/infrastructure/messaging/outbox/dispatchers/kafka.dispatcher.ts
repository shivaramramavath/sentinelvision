import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { Kafka, logLevel, type Producer } from 'kafkajs';
import { APP_CONFIG } from '../../../../configuration/configuration.module.js';
import type { AppConfig } from '../../../../configuration/env.schema.js';
import type { OutboxMessage } from '../outbox.entity.js';
import type { IOutboxDispatcher } from './outbox-dispatcher.interface.js';

@Injectable()
export class KafkaDispatcher
  implements IOutboxDispatcher, OnApplicationShutdown
{
  readonly type = 'kafka.event' as const;
  private readonly logger = new Logger(KafkaDispatcher.name);
  private readonly producer: Producer;
  private connected = false;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    const kafka = new Kafka({
      clientId: 'sentinel-outbox-relay',
      brokers: config.KAFKA_BROKERS.split(',').map((b) => b.trim()),
      logLevel: logLevel.NOTHING,
    });
    this.producer = kafka.producer();
  }

  async dispatch(msg: OutboxMessage): Promise<void> {
    if (!this.connected) {
      await this.producer.connect();
      this.connected = true;
    }
    const key =
      typeof msg.payload.key === 'string' ? msg.payload.key : msg.messageId;
    await this.producer.send({
      topic: msg.destination,
      messages: [{ key, value: JSON.stringify(msg.payload) }],
    });
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect();
      this.connected = false;
      this.logger.log('Kafka outbox producer disconnected gracefully');
    }
  }
}
