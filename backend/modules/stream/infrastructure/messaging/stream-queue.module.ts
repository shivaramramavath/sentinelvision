import { Module } from '@nestjs/common';
import { StreamModule } from '../../stream.module.js';
import { StreamProvisionProcessor } from './processors/stream-provision.processor.js';

@Module({
  imports: [StreamModule],
  providers: [StreamProvisionProcessor],
  exports: [StreamProvisionProcessor],
})
export class StreamQueueModule {}
