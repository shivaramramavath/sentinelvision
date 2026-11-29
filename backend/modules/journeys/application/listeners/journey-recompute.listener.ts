import { Inject, Injectable, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import {
  getQueueToken,
  QUEUE_NAMES,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import {
  CANDIDATE_CONFIRMED_EVENT,
  SIGHTING_CONFIRMED_EVENT,
} from '../../../reviews/domain/events/review.events.js';
import { SIGHTING_CHANGED_EVENT } from '../../../sightings/domain/events/sighting-changed.event.js';
import { SIGHTING_TRAIL_CHANGED_EVENT } from '../../../verification/domain/events/verification.events.js';

const DEBOUNCE_DELAY_MS = 5000;

@Injectable()
export class JourneyRecomputeListener {
  constructor(
    @Optional()
    @Inject(getQueueToken(QUEUE_NAMES.journey))
    private readonly journeyQueue?: Queue,
  ) {}

  @OnEvent(CANDIDATE_CONFIRMED_EVENT)
  @OnEvent(SIGHTING_CONFIRMED_EVENT)
  @OnEvent(SIGHTING_TRAIL_CHANGED_EVENT)
  @OnEvent(SIGHTING_CHANGED_EVENT)
  async scheduleRecompute(payload: { caseId?: string }): Promise<void> {
    if (!this.journeyQueue || !payload?.caseId) return;
    const jobId = `journey-${payload.caseId}`;
    const existing = await this.journeyQueue.getJob(jobId).catch(() => null);
    if (existing) {
      await existing.remove().catch(() => undefined);
    }
    await this.journeyQueue.add(
      'recompute',
      { caseId: payload.caseId },
      {
        jobId,
        delay: DEBOUNCE_DELAY_MS,
        removeOnComplete: true,
      },
    );
  }
}
