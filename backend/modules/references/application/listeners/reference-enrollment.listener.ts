import { Inject, Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import {
  QUEUE_NAMES,
  getQueueToken,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import {
  REFERENCE_EVENTS,
  type ReferenceUploaded,
} from '../../domain/events/reference.events.js';
import type { EnrollReferenceJob } from '../../infrastructure/messaging/contracts/enroll-reference.job.js';

@Injectable()
export class ReferenceEnrollmentListener {
  constructor(
    @Inject(getQueueToken(QUEUE_NAMES.enroll))
    private readonly enrollQueue: Queue<EnrollReferenceJob>,
  ) {}

  @OnEvent(REFERENCE_EVENTS.Uploaded)
  async onUploaded(event: ReferenceUploaded): Promise<void> {
    await this.enrollQueue.add(
      'enroll',
      {
        caseId: event.caseId,
        referenceId: event.referenceId,
        actorId: event.actorId,
      },
      {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 100,
        removeOnFail: 200,
      },
    );
  }
}
