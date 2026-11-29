import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  SIGHTING_CHANGED_EVENT,
  type SightingChangedEvent,
} from '../../domain/events/sighting-changed.event.js';
import { SightingsListCacheService } from '../../infrastructure/cache/sightings-list-cache.service.js';
import { SightingsObjectCacheService } from '../../infrastructure/cache/sightings-object-cache.service.js';

@Injectable()
export class SightingCacheListener {
  constructor(
    private readonly objectCache: SightingsObjectCacheService,
    private readonly listCache: SightingsListCacheService,
  ) {}

  @OnEvent(SIGHTING_CHANGED_EVENT)
  async handleSightingChanged(event: SightingChangedEvent): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.sightingId),
      this.listCache.invalidateAll(),
    ]);
  }
}
