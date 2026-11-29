import { Module } from '@nestjs/common';
import { AlertsModule } from './alerts.module.js';
import { FanoutProcessor } from './infrastructure/messaging/processors/fanout.processor.js';

@Module({
  imports: [AlertsModule],
  providers: [FanoutProcessor],
  exports: [FanoutProcessor],
})
export class AlertsQueueModule {}
