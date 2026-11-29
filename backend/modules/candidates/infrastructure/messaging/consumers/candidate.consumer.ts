import {
  Inject,
  Injectable,
  Logger,
  Optional,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { Redis } from 'ioredis';
import { Kafka, type Consumer } from 'kafkajs';
import type {
  IEventValidator,
  MatchesCandidateV1,
} from '../../../../../libs/common/events/event-validator.js';
import { APP_CONFIG } from '../../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../../libs/configuration/env.schema.js';
import {
  BaseEventHandler,
  type EventMessageContext,
} from '../../../../../libs/infrastructure/messaging/events/base-event.handler.js';
import {
  EVENT_PUBLISHER,
  type IEventPublisher,
} from '../../../../../libs/infrastructure/messaging/kafka/event-publisher.interface.js';
import { REDIS_CLIENT } from '../../../../../libs/infrastructure/redis/redis.constants.js';
import {
  CANDIDATE_EVENT_VALIDATOR,
  CANDIDATE_INGESTOR,
} from '../../../candidates.tokens.js';
import type { ICandidateIngestor } from '../../../domain/interfaces/candidate-ingestor.interface.js';

const IDEMPOTENCY_TTL_SEC = 86_400;
const MAX_RETRIES = 3;

@Injectable()
export class CandidateEventHandler extends BaseEventHandler<MatchesCandidateV1> {
  private readonly logger = new Logger(CandidateEventHandler.name);

  constructor(
    @Inject(CANDIDATE_EVENT_VALIDATOR) validator: IEventValidator,
    @Inject(CANDIDATE_INGESTOR) private readonly ingestor: ICandidateIngestor,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(EVENT_PUBLISHER) private readonly publisher: IEventPublisher,
  ) {
    super('matches.candidate', validator);
  }

  protected async handle(
    payload: MatchesCandidateV1,
    _context: EventMessageContext,
  ): Promise<void> {
    const idempKey = `evt:${payload.eventId}`;
    const claimed = await this.redis.set(
      idempKey,
      '1',
      'EX',
      IDEMPOTENCY_TTL_SEC,
      'NX',
    );
    if (claimed !== 'OK') {
      this.logger.debug(
        `Duplicate matches.candidate event skipped: ${payload.eventId}`,
      );
      return;
    }

    let lastErr: unknown;
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt += 1) {
      try {
        await this.ingestor.ingest(payload);
        return;
      } catch (err: unknown) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.warn(
          `Ingest attempt ${attempt}/${MAX_RETRIES} failed for ${payload.eventId}: ${msg}`,
        );
        if (attempt < MAX_RETRIES) {
          await new Promise((r) => setTimeout(r, 50 * attempt));
        }
      }
    }

    const errMsg = lastErr instanceof Error ? lastErr.message : String(lastErr);
    await this.publisher.publish('matches.candidate.dlq', payload.caseId, {
      eventId: payload.eventId,
      failedAt: new Date().toISOString(),
      error: errMsg,
      payload,
    });
  }
}

@Injectable()
export class CandidateKafkaConsumer implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(CandidateKafkaConsumer.name);
  private consumer: Consumer | null = null;

  constructor(
    private readonly handler: CandidateEventHandler,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.config?.KAFKA_BROKERS || this.config.NODE_ENV === 'test') {
      return;
    }
    const brokers = this.config.KAFKA_BROKERS.split(',')
      .map((b) => b.trim())
      .filter(Boolean);
    if (brokers.length === 0) return;

    const kafka = new Kafka({
      clientId: 'sentinel-worker-candidates',
      brokers,
    });
    this.consumer = kafka.consumer({ groupId: 'sentinel-candidates-group' });
    await this.consumer.connect();
    await this.consumer.subscribe({
      topic: 'matches.candidate',
      fromBeginning: false,
    });
    await this.consumer.run({
      eachMessage: async ({ message }) => {
        if (!message.value) return;
        try {
          const parsed: unknown = JSON.parse(message.value.toString('utf8'));
          const normalizedHeaders: Record<string, Buffer | string | undefined> =
            {};
          for (const [k, v] of Object.entries(message.headers ?? {})) {
            normalizedHeaders[k] = Array.isArray(v) ? v[0] : v;
          }
          await this.handler.process(parsed, normalizedHeaders);
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          this.logger.error(
            `Failed processing matches.candidate message: ${msg}`,
          );
        }
      },
    });
  }

  async onModuleDestroy(): Promise<void> {
    if (this.consumer) {
      await this.consumer.disconnect().catch(() => undefined);
      this.consumer = null;
    }
  }
}
