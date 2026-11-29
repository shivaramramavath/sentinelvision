import { Module } from '@nestjs/common';
import { ReferencesModule } from './references.module.js';
import { EnrollReferenceProcessor } from './infrastructure/messaging/processors/enroll-reference.processor.js';

@Module({
  imports: [ReferencesModule],
  providers: [EnrollReferenceProcessor],
  exports: [EnrollReferenceProcessor],
})
export class ReferencesQueueModule {}
