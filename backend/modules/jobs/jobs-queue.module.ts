import { Module } from '@nestjs/common';
import { JobsModule } from './jobs.module.js';

@Module({
  imports: [JobsModule],
  exports: [JobsModule],
})
export class JobsQueueModule {}
