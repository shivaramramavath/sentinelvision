import { Module } from '@nestjs/common';
import { DatasetBuildProcessor } from './infrastructure/messaging/processors/dataset-build.processor.js';
import { LearningModule } from './learning.module.js';

@Module({
  imports: [LearningModule],
  providers: [DatasetBuildProcessor],
  exports: [DatasetBuildProcessor],
})
export class LearningQueueModule {}
