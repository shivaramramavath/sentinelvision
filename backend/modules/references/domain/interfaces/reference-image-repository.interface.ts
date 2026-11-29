import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { ReferenceImageEntity } from '../entities/reference-image.entity.js';

export interface IReferenceImageRepository extends IRepository<ReferenceImageEntity> {
  findByCaseId(caseId: string): Promise<ReferenceImageEntity[]>;
  countUploadedByCaseId(caseId: string): Promise<number>;
  countAcceptedByCaseId(caseId: string): Promise<number>;
}
