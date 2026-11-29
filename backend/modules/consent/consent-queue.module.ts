import { Module } from '@nestjs/common';
import { ConsentModule } from './consent.module.js';
import { ConsentExpiryJob } from './infrastructure/jobs/consent-expiry.job.js';

@Module({
  imports: [ConsentModule],
  providers: [ConsentExpiryJob],
  exports: [ConsentExpiryJob],
})
export class ConsentQueueModule {}
