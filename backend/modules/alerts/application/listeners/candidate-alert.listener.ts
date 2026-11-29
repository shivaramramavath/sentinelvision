import { Inject, Injectable, Optional } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import {
  getQueueToken,
  QUEUE_NAMES,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { VERIFICATION_DECIDED_EVENT } from '../../../verification/domain/events/verification.events.js';
import {
  NotificationSeverity,
  NotificationType,
} from '../../domain/enums/alert.enums.js';

export interface VerificationDecidedPayload {
  sightingId: string;
  caseId: string;
  caseNumber?: string;
  cameraId?: string;
  cameraName?: string;
  candidateId?: string;
  band?: string;
  outcome: 'AUTO_ACCEPT' | 'NEEDS_HUMAN' | 'DISCARD';
  reasons: string[];
  alertKind: 'informational' | 'action_required';
}

@Injectable()
export class CandidateAlertListener {
  constructor(
    @Optional()
    @Inject(getQueueToken(QUEUE_NAMES.fanout))
    private readonly fanoutQueue?: Queue,
  ) {}

  @OnEvent(VERIFICATION_DECIDED_EVENT)
  async onVerificationDecided(
    payload: VerificationDecidedPayload,
  ): Promise<void> {
    if (!this.fanoutQueue || payload.outcome === 'DISCARD') return;

    const actionRequired = payload.alertKind === 'action_required';
    const cameraLabel = payload.cameraName ?? payload.cameraId ?? 'Camera';
    const title = actionRequired
      ? `Please verify a possible sighting on ${cameraLabel}`
      : `Seen on ${cameraLabel} (ML-verified)`;

    await this.fanoutQueue.add(
      'fanout',
      {
        candidateId: payload.candidateId ?? payload.sightingId,
        caseId: payload.caseId,
        caseNumber: payload.caseNumber ?? payload.caseId,
        cameraId: payload.cameraId ?? '',
        cameraName: cameraLabel,
        sightingId: payload.sightingId,
        ts: new Date().toISOString(),
        band: payload.band ?? 'medium',
        severity: actionRequired
          ? NotificationSeverity.Action
          : NotificationSeverity.Info,
        actionRequired,
        reasons: payload.reasons ?? [],
        type: NotificationType.Candidate,
        title,
      },
      { removeOnComplete: true },
    );
  }
}
