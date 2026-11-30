import { Module } from '@nestjs/common';
import { StorageModule } from '../../libs/infrastructure/storage/storage.module.js';
import { ReportProcessor } from './infrastructure/messaging/processors/report.processor.js';
import { ReportsModule } from './reports.module.js';

@Module({
  imports: [ReportsModule, StorageModule],
  providers: [ReportProcessor],
  exports: [ReportProcessor],
})
export class ReportsQueueModule {}
