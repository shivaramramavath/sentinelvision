import { Module } from '@nestjs/common';
import { EvidenceModule } from './evidence.module.js';
import { EvidenceProcessor } from './infrastructure/messaging/processors/evidence.processor.js';

@Module({
  imports: [EvidenceModule],
  providers: [EvidenceProcessor],
  exports: [EvidenceProcessor],
})
export class EvidenceQueueModule {}
