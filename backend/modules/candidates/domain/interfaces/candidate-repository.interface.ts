import type {
  IRepository,
  TxSessionContext,
} from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { CandidateEntity } from '../entities/candidate.entity.js';
import type {
  Band,
  CandidateStatus,
  EvidenceStatus,
} from '../enums/candidate.enums.js';

export interface CandidateListFilter {
  caseId?: string;
  band?: Band;
  status?: CandidateStatus;
  cursor?: string;
  limit?: number;
}

export interface ICandidateRepository extends IRepository<CandidateEntity> {
  findByEventId(
    eventId: string,
    ctx?: TxSessionContext,
  ): Promise<CandidateEntity | null>;
  listFiltered(filter: CandidateListFilter): Promise<CandidateEntity[]>;
  updateEvidenceStatus(
    candidateId: string,
    evidenceStatus: EvidenceStatus,
    ctx?: TxSessionContext,
  ): Promise<void>;
}
