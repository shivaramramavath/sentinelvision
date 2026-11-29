import {
  BadRequestException,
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
import { CANDIDATE_REPOSITORY } from '../../../candidates/candidates.tokens.js';
import type { CandidateEntity } from '../../../candidates/domain/entities/candidate.entity.js';
import { CandidateStatus } from '../../../candidates/domain/enums/candidate.enums.js';
import type { ICandidateRepository } from '../../../candidates/domain/interfaces/candidate-repository.interface.js';
import { CASE_REPOSITORY } from '../../../cases/cases.tokens.js';
import type { ICaseRepository } from '../../../cases/domain/interfaces/case-repository.interface.js';
import type { IReviewRepository } from '../../domain/interfaces/review-repository.interface.js';
import { REVIEW_REPOSITORY } from '../../reviews.tokens.js';
import {
  BaseReviewCommand,
  type ReviewContext,
} from './base-review.command.js';

@Injectable()
export class RejectCandidateCommand extends BaseReviewCommand<CandidateEntity> {
  protected readonly actionName = 'candidate.reject';

  constructor(
    @Inject(CANDIDATE_REPOSITORY)
    private readonly candidateRepo: ICandidateRepository,
    @Inject(REVIEW_REPOSITORY)
    private readonly reviewRepo: IReviewRepository,
    @Inject(AUDIT_WRITER) auditWriter: IAuditWriter,
    events: EventEmitter2,
    @Optional()
    @Inject(CASE_REPOSITORY)
    private readonly caseRepo?: ICaseRepository,
    @Optional()
    @Inject(getQueueToken(QUEUE_NAMES.feedback))
    private readonly feedbackQueue?: Queue,
    @Optional()
    @Inject(REALTIME_PUBLISHER)
    realtime?: IRealtimePublisher,
  ) {
    super(auditWriter, events, realtime);
  }

  protected async apply(ctx: ReviewContext): Promise<CandidateEntity> {
    const candidate = await this.candidateRepo.findById(ctx.targetId);
    if (!candidate) {
      throw new NotFoundException(`Candidate '${ctx.targetId}' not found`);
    }

    const c = this.caseRepo
      ? await this.caseRepo.findById(candidate.caseId).catch(() => null)
      : null;
    if (c?.priority === 'critical' && !ctx.note?.trim()) {
      throw new BadRequestException(
        'Rejection note is required for critical cases',
      );
    }

    await this.reviewRepo.create({
      candidateId: candidate.id,
      reviewerId: ctx.actor.id,
      decision: 'rejected',
      note: ctx.note,
      secondApproverId: null,
    });

    const updated =
      (await this.candidateRepo.update(candidate.id, {
        status: CandidateStatus.Rejected,
      })) ?? candidate;

    if (this.feedbackQueue) {
      await this.feedbackQueue.add(
        'hard_negative',
        {
          type: 'hard_negative',
          candidateId: candidate.id,
          caseId: candidate.caseId,
          source: 'human_rejected',
        },
        { removeOnComplete: true },
      );
    }

    return updated;
  }

  protected auditMeta(_ctx: ReviewContext, result: CandidateEntity) {
    return {
      targetType: 'candidate' as const,
      caseId: result.caseId,
      decision: 'rejected' as const,
      status: result.status,
    };
  }
}
