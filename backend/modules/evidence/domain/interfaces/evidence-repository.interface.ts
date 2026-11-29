import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { EvidenceEntity } from '../entities/evidence.entity.js';

export interface IEvidenceRepository extends IRepository<EvidenceEntity> {
  findByCandidateId(candidateId: string): Promise<EvidenceEntity[]>;
  findByCandidateIds(
    candidateIds: string[],
  ): Promise<Record<string, EvidenceEntity[]>>;
}
