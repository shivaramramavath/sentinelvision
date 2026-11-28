import type { AuditEventType } from '../enums/audit-event-type.enum.js';

export interface AuditEntryRecord {
  seq: number;
  type: AuditEventType;
  actorId?: string;
  subjectType?: string;
  subjectId?: string;
  payload: Record<string, unknown>;
  ts: Date;
  prevHash: string;
  hash: string;
  hashVersion?: number;
}

export interface AuditRecordInput {
  type: AuditEventType;
  actorId?: string;
  subjectType?: string;
  subjectId?: string;
  payload?: Record<string, unknown>;
  ts?: Date;
}

export interface AuditQuery {
  type?: AuditEventType;
  actorId?: string;
  subjectType?: string;
  subjectId?: string;
  from?: Date;
  to?: Date;
  limit?: number;
  offset?: number;
}

export interface PaginatedAudit {
  items: AuditEntryRecord[];
  total: number;
  limit: number;
  offset: number;
}

export interface VerifyResult {
  ok: boolean;
  checked: number;
  firstBadSeq?: number;
  reason?: 'hash' | 'prev' | 'gap';
}
