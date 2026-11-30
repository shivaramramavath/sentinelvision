import { Module } from '@nestjs/common';
import { ComplianceModule } from './compliance.module.js';

@Module({
  imports: [ComplianceModule],
  exports: [ComplianceModule],
})
export class ComplianceQueueModule {}
