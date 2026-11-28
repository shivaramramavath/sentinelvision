import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  CASE_EVENTS,
  type CaseActivated,
  type CaseClosed,
  type CaseDeleted,
  type CaseStatusChanged,
  type CaseUpdated,
} from '../../domain/events/case.events.js';
import { CasesListCacheService } from '../../infrastructure/cache/cases-list-cache.service.js';
import { CasesObjectCacheService } from '../../infrastructure/cache/cases-object-cache.service.js';

@Injectable()
export class CasesCacheListener {
  constructor(
    private readonly objectCache: CasesObjectCacheService,
    private readonly listCache: CasesListCacheService,
  ) {}

  @OnEvent(CASE_EVENTS.Created)
  async onCreated(): Promise<void> {
    await this.listCache.invalidateAll();
  }

  @OnEvent(CASE_EVENTS.Updated)
  async onUpdated(event: CaseUpdated): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.caseId),
      this.listCache.invalidateAll(),
    ]);
  }

  @OnEvent(CASE_EVENTS.Activated)
  async onActivated(event: CaseActivated): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.caseId),
      this.listCache.invalidateAll(),
    ]);
  }

  @OnEvent(CASE_EVENTS.StatusChanged)
  async onStatusChanged(event: CaseStatusChanged): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.caseId),
      this.listCache.invalidateAll(),
    ]);
  }

  @OnEvent(CASE_EVENTS.Closed)
  async onClosed(event: CaseClosed): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.caseId),
      this.listCache.invalidateAll(),
    ]);
  }

  @OnEvent(CASE_EVENTS.Deleted)
  async onDeleted(event: CaseDeleted): Promise<void> {
    await Promise.all([
      this.objectCache.invalidate(event.caseId),
      this.listCache.invalidateAll(),
    ]);
  }
}
