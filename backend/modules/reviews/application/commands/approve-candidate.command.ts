import {
  BadRequestException,
  ForbiddenException,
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
import type { IReviewRepository } from '../../domain/interfaces/review-repository.interface.js';
import { REVIEW_REPOSITORY } from '../../reviews.tokens.js';
import {
  BaseReviewCommand,
  type ReviewContext,
} from './base-review.command.js';

@Injectable()
export class ApproveCandidateCommand extends BaseReviewCommand<CandidateEntity> {
  protected readonly actionName = 'candidate.approve';

  constructor(
    @Inject(CANDIDATE_REPOSITORY)
    private readonly candidateRepo: ICandidateRepository,
    @Inject(REVIEW_REPOSITORY)
    private readonly reviewRepo: IReviewRepository,
    @Inject(AUDIT_WRITER) auditWriter: IAuditWriter,
    events: EventEmitter2,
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
    if (candidate.status !== CandidateStatus.AwaitingSecondApproval) {
      throw new BadRequestException(
        `Candidate '${ctx.targetId}' is not awaiting second approval`,
      );
    }

    const latest = await this.reviewRepo.findLatestByCandidateId(candidate.id);
    if (latest && latest.reviewerId === ctx.actor.id) {
      throw new ForbiddenException(
        'Four-eyes rule: second approver must be different from initial reviewer',
      );
    }
    if (latest) {
      await this.reviewRepo.setSecondApprover(latest.id, ctx.actor.id);
    }

    const updated =
      (await this.candidateRepo.update(candidate.id, {
        status: CandidateStatus.Confirmed,
      })) ?? candidate;

    if (this.feedbackQueue) {
      await this.feedbackQueue.add(
        'promotion',
        {
          type: 'promotion',
          candidateId: candidate.id,
          caseId: candidate.caseId,
          source: 'human_confirmed',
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
      decision: 'confirmed' as const,
      status: result.status,
    };
  }
}
