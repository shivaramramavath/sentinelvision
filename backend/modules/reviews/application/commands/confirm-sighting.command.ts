import {
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import type { Queue } from 'bullmq';
import {
  getQueueToken,
  QUEUE_NAMES,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import {
  type IRealtimePublisher,
  REALTIME_PUBLISHER,
} from '../../../../libs/infrastructure/websocket/index.js';
import { AUDIT_WRITER } from '../../../audit/audit.tokens.js';
import type { IAuditWriter } from '../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import type { SightingEntity } from '../../../sightings/domain/entities/sighting.entity.js';
import { SightingStatus } from '../../../sightings/domain/enums/sighting.enums.js';
import { SIGHTING_CHANGED_EVENT } from '../../../sightings/domain/events/sighting-changed.event.js';
import type { ISightingRepository } from '../../../sightings/domain/interfaces/sighting-repository.interface.js';
import { SIGHTING_REPOSITORY } from '../../../sightings/sightings.tokens.js';
import type { IAutoPauseService } from '../../../verification/domain/interfaces/verification-policy.interface.js';
import { AUTO_PAUSE_SERVICE } from '../../../verification/verification.tokens.js';
import { SIGHTING_CONFIRMED_EVENT } from '../../domain/events/review.events.js';
import type { IReviewRepository } from '../../domain/interfaces/review-repository.interface.js';
import { REVIEW_REPOSITORY } from '../../reviews.tokens.js';
import {
  BaseReviewCommand,
  type ReviewContext,
} from './base-review.command.js';

@Injectable()
export class ConfirmSightingCommand extends BaseReviewCommand<SightingEntity> {
  protected readonly actionName = 'sighting.confirm';

  constructor(
    @Inject(SIGHTING_REPOSITORY)
    private readonly sightingRepo: ISightingRepository,
    @Inject(REVIEW_REPOSITORY)
    private readonly reviewRepo: IReviewRepository,
    @Inject(AUDIT_WRITER) auditWriter: IAuditWriter,
    events: EventEmitter2,
    @Optional()
    @Inject(CASE_REPOSITORY)
    private readonly caseRepo?: ICaseRepository,
    @Optional()
    @Inject(AUTO_PAUSE_SERVICE)
    private readonly autoPause?: IAutoPauseService,
    @Optional()
    @Inject(getQueueToken(QUEUE_NAMES.feedback))
    private readonly feedbackQueue?: Queue,
    @Optional()
    @Inject(REALTIME_PUBLISHER)
    realtime?: IRealtimePublisher,
  ) {
    super(auditWriter, events, realtime);
  }

  protected async apply(ctx: ReviewContext): Promise<SightingEntity> {
    const sighting = await this.sightingRepo.findById(ctx.targetId);
    if (!sighting) {
      throw new NotFoundException(`Sighting '${ctx.targetId}' not found`);
    }

    const c = this.caseRepo
      ? await this.caseRepo.findById(sighting.caseId).catch(() => null)
      : null;
    const isCritical = c?.priority === 'critical';

    await this.reviewRepo.create({
      sightingId: sighting.id,
      reviewerId: ctx.actor.id,
      decision: 'confirmed',
      note: ctx.note,
      secondApproverId: null,
    });

    if (sighting.status === SightingStatus.MlVerified && this.autoPause) {
      await this.autoPause.recordOutcome(false);
    }

    const nextStatus = isCritical
      ? SightingStatus.Unverified
      : SightingStatus.Confirmed;

    await this.sightingRepo.recordDecision(sighting.id, nextStatus, {
      method: 'human',
      reasons: sighting.decision?.reasons ?? [],
      modelVersion: sighting.decision?.modelVersion ?? 'human',
      policyVersion: sighting.decision?.policyVersion ?? '1.0.0',
      thresholds: sighting.decision?.thresholds ?? {},
      scores: sighting.decision?.scores ?? {},
      decidedAt: new Date().toISOString(),
    });

    const updated = (await this.sightingRepo.findById(sighting.id)) ?? sighting;

    this.events.emit(SIGHTING_CHANGED_EVENT, {
      sightingId: updated.id,
      caseId: updated.caseId,
      cameraId: updated.cameraId,
      action: 'status_changed',
      status: updated.status,
    });

    if (!isCritical) {
      this.events.emit(SIGHTING_CONFIRMED_EVENT, {
        sightingId: updated.id,
        caseId: updated.caseId,
        actorId: ctx.actor.id,
      });
      if (this.feedbackQueue) {
        await this.feedbackQueue.add(
          'promotion',
          {
            type: 'promotion',
            sightingId: updated.id,
            candidateId: updated.candidateIds[0],
            caseId: updated.caseId,
            source: updated.spotCheck ? 'spot_check' : 'human_confirmed',
          },
          { removeOnComplete: true },
        );
      }
    }

    return updated;
  }

  protected auditMeta(_ctx: ReviewContext, result: SightingEntity) {
    return {
      targetType: 'sighting' as const,
      caseId: result.caseId,
      decision:
        result.status === SightingStatus.Confirmed
          ? ('confirmed' as const)
          : ('awaiting_second_approval' as const),
      status: result.status,
    };
  }
}
