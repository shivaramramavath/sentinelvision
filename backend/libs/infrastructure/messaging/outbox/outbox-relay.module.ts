import { Module } from '@nestjs/common';
import { DomainEventDispatcher } from './dispatchers/domain-event.dispatcher.js';
import { KafkaDispatcher } from './dispatchers/kafka.dispatcher.js';
import { OUTBOX_DISPATCHERS } from './dispatchers/outbox-dispatcher.interface.js';
import { QueueDispatcher } from './dispatchers/queue.dispatcher.js';
import { OutboxRelay } from './outbox.relay.js';

@Module({
  providers: [
    QueueDispatcher,
    KafkaDispatcher,
    DomainEventDispatcher,
    {
      provide: OUTBOX_DISPATCHERS,
      useFactory: (
        queue: QueueDispatcher,
        kafka: KafkaDispatcher,
        domain: DomainEventDispatcher,
      ) => [queue, kafka, domain],
      inject: [QueueDispatcher, KafkaDispatcher, DomainEventDispatcher],
    },
    OutboxRelay,
  ],
  exports: [OutboxRelay, OUTBOX_DISPATCHERS],
})
export class OutboxRelayModule {}
