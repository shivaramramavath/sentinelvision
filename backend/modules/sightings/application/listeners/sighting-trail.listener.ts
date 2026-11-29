import { Inject, Injectable, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import {
  getQueueToken,
  QUEUE_NAMES,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import {
  SIGHTING_CHANGED_EVENT,
  type SightingChangedEvent,
} from '../../domain/events/sighting-changed.event.js';
import { SightingStatus } from '../../domain/enums/sighting.enums.js';

@Injectable()
export class SightingTrailListener {
  constructor(
    @Optional()
    @Inject(getQueueToken(QUEUE_NAMES.trailSync))
    private readonly trailQueue?: Queue,
  ) {}

  @OnEvent(SIGHTING_CHANGED_EVENT)
  async onSightingChanged(event: SightingChangedEvent): Promise<void> {
    if (
      !this.trailQueue ||
      (event.action !== 'rejected' && event.status !== SightingStatus.Rejected)
    ) {
      return;
    }
    await this.trailQueue.add(
      'delete',
      {
        action: 'delete',
        sightingId: event.sightingId,
        caseId: event.caseId,
      },
      { jobId: `trail-del-${event.sightingId}`, removeOnComplete: true },
    );
  }

  @OnEvent('case.closed')
  async onCaseClosed(payload: { caseId?: string }): Promise<void> {
    if (!this.trailQueue || !payload?.caseId) return;
    await this.trailQueue.add(
      'delete-case',
      {
        action: 'delete',
        caseId: payload.caseId,
      },
      { jobId: `trail-del-case-${payload.caseId}`, removeOnComplete: true },
    );
  }
}
