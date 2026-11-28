import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { CaseEntity } from '../entities/case.entity.js';
import type { CasePriority, CaseStatus } from '../enums/case.enums.js';

export interface ListCasesQuery {
  q?: string;
  status?: CaseStatus;
  priority?: CasePriority;
  cursor?: string;
  limit?: number;
}

export interface CursorCasesResult {
  items: CaseEntity[];
  nextCursor: string | null;
}

export interface ICaseRepository extends IRepository<CaseEntity> {
  findByCaseNumber(caseNumber: string): Promise<CaseEntity | null>;
  listWithCursor(query: ListCasesQuery): Promise<CursorCasesResult>;
}

export interface IReferenceReadinessChecker {
  hasAcceptedReference(caseId: string): Promise<boolean>;
}
