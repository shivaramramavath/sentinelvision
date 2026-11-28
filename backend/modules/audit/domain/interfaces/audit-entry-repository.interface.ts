import type {
  AuditEntryRecord,
  AuditQuery,
  AuditRecordInput,
  PaginatedAudit,
} from '../entities/audit-entry.entity.js';
import type { AuditEventType } from '../enums/audit-event-type.enum.js';

export interface IAuditRepository {
  append(entry: AuditEntryRecord): Promise<void>;
  last(): Promise<AuditEntryRecord | null>;
  stream(fromSeq?: number, toSeq?: number): AsyncIterable<AuditEntryRecord>;
  search(query: AuditQuery): Promise<PaginatedAudit>;
}

export interface IAuditWriter {
  record(input: AuditRecordInput): Promise<void>;
}

export interface LedgerHashInput {
  seq: number;
  type: AuditEventType;
  actorId?: string;
  subjectType?: string;
  subjectId?: string;
  payload: Record<string, unknown>;
  ts: Date;
}

export interface ILedgerHasher {
  readonly genesisPrevHash: string;
  hash(prevHash: string, entry: LedgerHashInput): string;
}
