import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
} from '@nestjs/common';
import { Kafka, type Producer } from 'kafkajs';
import { APP_CONFIG } from '../../../configuration/configuration.module.js';
import type { AppConfig } from '../../../configuration/env.schema.js';
import type { IEventPublisher } from './event-publisher.interface.js';

@Injectable()
export class KafkaEventPublisher implements IEventPublisher, OnModuleDestroy {
  private readonly logger = new Logger(KafkaEventPublisher.name);
  private readonly producer: Producer;
  private connected = false;
  private connecting: Promise<void> | null = null;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    const brokers = config.KAFKA_BROKERS.split(',')
      .map((b) => b.trim())
      .filter(Boolean);
    const kafka = new Kafka({
      clientId: 'sentinel-backend',
      brokers,
    });
    this.producer = kafka.producer({
      allowAutoTopicCreation: false,
    });
  }

  async publish(topic: string, key: string, payload: unknown): Promise<void> {
    try {
      await this.ensureConnected();
      await this.producer.send({
        topic,
        acks: 1,
        timeout: 5000,
        messages: [{ key, value: JSON.stringify(payload) }],
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.warn(`Kafka publish to ${topic} failed: ${msg}`);
    }
  }

  async onModuleDestroy(): Promise<void> {
    if (this.connected) {
      await this.producer.disconnect().catch(() => undefined);
      this.connected = false;
    }
  }

  private async ensureConnected(): Promise<void> {
    if (this.connected) return;
    if (!this.connecting) {
      this.connecting = this.producer
        .connect()
        .then(() => {
          this.connected = true;
        })
        .finally(() => {
          this.connecting = null;
        });
    }
    await this.connecting;
  }
}
