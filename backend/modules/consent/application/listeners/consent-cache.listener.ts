import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  CONSENT_EVENTS,
  type ConsentCreated,
  type ConsentRenewed,
  type ConsentRevoked,
} from '../../domain/events/consent.events.js';
import { ConsentListCacheService } from '../../infrastructure/cache/consent-list-cache.service.js';
import { ConsentObjectCacheService } from '../../infrastructure/cache/consent-object-cache.service.js';

@Injectable()
export class ConsentCacheListener {
  constructor(
    private readonly objectCache: ConsentObjectCacheService,
    private readonly listCache: ConsentListCacheService,
  ) {}

  @OnEvent(CONSENT_EVENTS.Created)
  async onCreated(event: ConsentCreated): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.cameraId),
      this.listCache.invalidateAll(),
    ]);
  }

  @OnEvent(CONSENT_EVENTS.Renewed)
  async onRenewed(event: ConsentRenewed): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.cameraId),
      this.listCache.invalidateAll(),
    ]);
  }

  @OnEvent(CONSENT_EVENTS.Revoked)
  async onRevoked(event: ConsentRevoked): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.cameraId),
      this.listCache.invalidateAll(),
    ]);
  }
}
