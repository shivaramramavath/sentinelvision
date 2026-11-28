import { Module } from '@nestjs/common';
import { AuditModule } from '../../audit.module.js';
import { AuditProcessor } from './processors/audit.processor.js';

@Module({
  imports: [AuditModule],
  providers: [AuditProcessor],
  exports: [AuditProcessor],
})
export class AuditQueueModule {}
