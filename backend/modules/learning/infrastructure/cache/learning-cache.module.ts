import { Module } from '@nestjs/common';
import { LearningListCacheService } from './learning-list-cache.service.js';
import { LearningObjectCacheService } from './learning-object-cache.service.js';

@Module({
  providers: [LearningObjectCacheService, LearningListCacheService],
  exports: [LearningObjectCacheService, LearningListCacheService],
})
export class LearningCacheModule {}
