import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { LearningListCacheService } from '../../infrastructure/cache/learning-list-cache.service.js';

@Injectable()
export class LearningCacheListener {
  constructor(private readonly listCache: LearningListCacheService) {}

  @OnEvent('learning.dataset.built')
  @OnEvent('learning.permission.changed')
  async invalidate(): Promise<void> {
    await this.listCache.invalidateAll().catch(() => undefined);
  }
}
