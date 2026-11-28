import { Global, Module, type Provider } from '@nestjs/common';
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
  providers: [QueueFactory, WriteBehindBuffer, ...queueProviders],
  exports: [QueueFactory, WriteBehindBuffer, ...queueProviders],
})
export class MessagingModule {}
