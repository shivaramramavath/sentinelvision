import { Module } from '@nestjs/common';
import { FeedbackModule } from './feedback.module.js';
import { FeedbackProcessor } from './infrastructure/messaging/processors/feedback.processor.js';

@Module({
  imports: [FeedbackModule],
  providers: [FeedbackProcessor],
  exports: [FeedbackProcessor],
})
export class FeedbackQueueModule {}
