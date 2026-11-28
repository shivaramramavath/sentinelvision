import { Inject, Injectable } from '@nestjs/common';
import type { Queue } from 'bullmq';
import { RequestContext } from '../../../../libs/common/observability/request-context.js';
import {
  QUEUE_NAMES,
  getQueueToken,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { AUDIT_REPOSITORY } from '../../audit.tokens.js';
import type {
  AuditQuery,
  AuditRecordInput,
  PaginatedAudit,
} from '../../domain/entities/audit-entry.entity.js';
import type {
  IAuditRepository,
  IAuditWriter,
} from '../../domain/interfaces/audit-entry-repository.interface.js';
import type { AuditWriteJob } from '../../infrastructure/messaging/contracts/audit.job.js';

@Injectable()
export class AuditService implements IAuditWriter {
  constructor(
    @Inject(getQueueToken(QUEUE_NAMES.audit))
    private readonly auditQueue: Queue<AuditWriteJob>,
    @Inject(AUDIT_REPOSITORY)
    private readonly repo: IAuditRepository,
  ) {}

  async record(input: AuditRecordInput): Promise<void> {
    await this.auditQueue.add('audit-write', {
      type: input.type,
      ...(input.actorId !== undefined ? { actorId: input.actorId } : {}),
      ...(input.subjectType !== undefined
        ? { subjectType: input.subjectType }
        : {}),
      ...(input.subjectId !== undefined ? { subjectId: input.subjectId } : {}),
      payload: input.payload ?? {},
      ts: (input.ts ?? new Date()).toISOString(),
      requestId: RequestContext.getRequestId(),
    });
  }

  async search(query: AuditQuery): Promise<PaginatedAudit> {
    return this.repo.search(query);
  }
}
