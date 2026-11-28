import type { AuditEventType } from '../../../domain/enums/audit-event-type.enum.js';

export interface AuditWriteJob {
  type: AuditEventType;
  actorId?: string;
  subjectType?: string;
  subjectId?: string;
  payload: Record<string, unknown>;
  ts: string;
  requestId?: string;
}
