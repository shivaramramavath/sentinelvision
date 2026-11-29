import { Module } from '@nestjs/common';
import { VerificationListCacheService } from './verification-list-cache.service.js';
import { VerificationObjectCacheService } from './verification-object-cache.service.js';

@Module({
  providers: [VerificationObjectCacheService, VerificationListCacheService],
  exports: [VerificationObjectCacheService, VerificationListCacheService],
})
export class VerificationCacheModule {}
