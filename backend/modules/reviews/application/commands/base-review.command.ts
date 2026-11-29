import { EventEmitter2 } from '@nestjs/event-emitter';
import type { IAuditWriter } from '../../../../audit/domain/interfaces/audit-entry-repository.interface.js';
import { AuditEventType } from '../../../../audit/domain/enums/audit-event-type.enum.js';
import type { IRealtimePublisher } from '../../../../libs/infrastructure/websocket/index.js';
import { REVIEW_COMPLETED_EVENT } from '../../domain/events/review.events.js';

export interface ReviewActor {
  id: string;
  role: string;
}

export interface ReviewContext {
  targetId: string;
  actor: ReviewActor;
  note?: string;
}

export interface ReviewCommand<TResult = unknown> {
  execute(ctx: ReviewContext): Promise<TResult>;
}

export abstract class BaseReviewCommand<
  TResult = unknown,
> implements ReviewCommand<TResult> {
  protected abstract readonly actionName: string;

  protected constructor(
    protected readonly auditWriter: IAuditWriter,
    protected readonly events: EventEmitter2,
    protected readonly realtime?: IRealtimePublisher,
  ) {}

  async execute(ctx: ReviewContext): Promise<TResult> {
    const result = await this.apply(ctx);
    const meta = this.auditMeta(ctx, result);

    await this.auditWriter.record({
      type: AuditEventType.CaseUpdated,
      actorId: ctx.actor.id,
      subjectType: meta.targetType,
      subjectId: ctx.targetId,
      payload: {
        action: this.actionName,
        decision: meta.decision,
        note: ctx.note,
      },
    });

    this.events.emit(REVIEW_COMPLETED_EVENT, {
      targetType: meta.targetType,
      targetId: ctx.targetId,
      caseId: meta.caseId,
      decision: meta.decision,
      actorId: ctx.actor.id,
      ts: new Date().toISOString(),
    });

    if (this.realtime) {
      await this.realtime.emitToRoom(
        `case:${meta.caseId}`,
        'review.completed',
        {
          targetType: meta.targetType,
          targetId: ctx.targetId,
          caseId: meta.caseId,
          decision: meta.decision,
        },
      );
      if (meta.targetType === 'candidate') {
        await this.realtime.emitToRoom(
          `case:${meta.caseId}`,
          'candidate.updated',
          {
            candidateId: ctx.targetId,
            caseId: meta.caseId,
            status: meta.status,
          },
        );
      }
    }

    return result;
  }

  protected abstract apply(ctx: ReviewContext): Promise<TResult>;

  protected abstract auditMeta(
    ctx: ReviewContext,
    result: TResult,
  ): {
    targetType: 'candidate' | 'sighting';
    caseId: string;
    decision: 'confirmed' | 'rejected' | 'awaiting_second_approval';
    status: string;
  };
}
