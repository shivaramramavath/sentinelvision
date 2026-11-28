import { Global, Module, type Provider } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  OUTBOX,
  OutboxMessage,
  OutboxMessageSchema,
} from './outbox/outbox.entity.js';
import { OutboxPublisher } from './outbox/outbox.publisher.js';
import { OutboxRepository } from './outbox/outbox.repository.js';
import { EVENT_PUBLISHER } from './kafka/event-publisher.interface.js';
import { KafkaEventPublisher } from './kafka/kafka-event.publisher.js';
import { QueueFactory } from './queue/queue.factory.js';
import { getQueueToken, QUEUE_NAMES } from './queue/queue-names.js';
import { WriteBehindBuffer } from './write-behind.buffer.js';

const queueProviders: Provider[] = Object.values(QUEUE_NAMES).map((name) => ({
  provide: getQueueToken(name),
  inject: [QueueFactory],
  useFactory: (factory: QueueFactory) => factory.create(name),
}));

@Global()
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: OutboxMessage.name, schema: OutboxMessageSchema },
    ]),
  ],
  providers: [
    QueueFactory,
    WriteBehindBuffer,
    OutboxRepository,
    OutboxPublisher,
    {
      provide: OUTBOX,
      useExisting: OutboxPublisher,
    },
    KafkaEventPublisher,
    {
      provide: EVENT_PUBLISHER,
      useExisting: KafkaEventPublisher,
    },
    ...queueProviders,
  ],
  exports: [
    QueueFactory,
    WriteBehindBuffer,
    OutboxRepository,
    OutboxPublisher,
    OUTBOX,
    KafkaEventPublisher,
    EVENT_PUBLISHER,
    ...queueProviders,
  ],
})
export class MessagingModule {}
