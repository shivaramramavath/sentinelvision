import { Global, Module, type Provider } from '@nestjs/common';
import { QueueFactory } from './queue/queue.factory.js';
import { getQueueToken, QUEUE_NAMES } from './queue/queue-names.js';

const queueProviders: Provider[] = Object.values(QUEUE_NAMES).map((name) => ({
  provide: getQueueToken(name),
  inject: [QueueFactory],
  useFactory: (factory: QueueFactory) => factory.create(name),
}));

@Global()
@Module({
  providers: [QueueFactory, ...queueProviders],
  exports: [QueueFactory, ...queueProviders],
})
export class MessagingModule {}
