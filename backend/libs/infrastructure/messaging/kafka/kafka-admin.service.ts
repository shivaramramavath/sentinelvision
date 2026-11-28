import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { type Admin, Kafka, logLevel } from 'kafkajs';
import { APP_CONFIG } from '../../../configuration/configuration.module.js';
import type { AppConfig } from '../../../configuration/env.schema.js';

@Injectable()
export class KafkaAdminService implements OnApplicationShutdown {
  private readonly logger = new Logger(KafkaAdminService.name);
  private readonly admin: Admin;
  private connected = false;

  constructor(@Inject(APP_CONFIG) config: AppConfig) {
    const kafka = new Kafka({
      clientId: 'sentinel-api-health',
      brokers: config.KAFKA_BROKERS.split(',').map((b) => b.trim()),
      logLevel: logLevel.NOTHING,
      retry: { retries: 1 },
    });
    this.admin = kafka.admin();
  }

  async ping(): Promise<void> {
    if (!this.connected) {
      await this.admin.connect();
      this.connected = true;
    }
    await this.admin.fetchTopicMetadata({ topics: [] });
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.connected) {
      await this.admin.disconnect();
      this.connected = false;
      this.logger.log('Kafka admin disconnected gracefully');
    }
  }
}
