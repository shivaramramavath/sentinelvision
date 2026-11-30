import { Module } from '@nestjs/common';
import { ReindexProcessor } from './infrastructure/messaging/processors/reindex.processor.js';
import { ModelsModule } from './models.module.js';

@Module({
  imports: [ModelsModule],
  providers: [ReindexProcessor],
  exports: [ReindexProcessor],
})
export class ModelsQueueModule {}
