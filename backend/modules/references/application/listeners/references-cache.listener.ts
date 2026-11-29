import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  REFERENCE_EVENTS,
  type ReferenceDeleted,
  type ReferenceUploaded,
} from '../../domain/events/reference.events.js';
import { ReferencesListCacheService } from '../../infrastructure/cache/references-list-cache.service.js';
import { ReferencesObjectCacheService } from '../../infrastructure/cache/references-object-cache.service.js';

@Injectable()
export class ReferencesCacheListener {
  constructor(
    private readonly objectCache: ReferencesObjectCacheService,
    private readonly listCache: ReferencesListCacheService,
  ) {}

  @OnEvent(REFERENCE_EVENTS.Uploaded)
  async onUploaded(event: ReferenceUploaded): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.referenceId),
      this.listCache.invalidateAll(),
    ]);
  }

  @OnEvent(REFERENCE_EVENTS.Deleted)
  async onDeleted(event: ReferenceDeleted): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.referenceId),
      this.listCache.invalidateAll(),
    ]);
  }
}
