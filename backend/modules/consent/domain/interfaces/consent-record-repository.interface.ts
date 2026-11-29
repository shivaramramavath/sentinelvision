import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { ConsentRecordEntity } from '../entities/consent-record.entity.js';

export interface IConsentRecordRepository extends IRepository<ConsentRecordEntity> {
  findLatestByCameraId(cameraId: string): Promise<ConsentRecordEntity | null>;
  findLatestByCameraIds(
    cameraIds: string[],
  ): Promise<Map<string, ConsentRecordEntity>>;
  revokeActiveForCamera(
    cameraId: string,
    actorId: string,
    at: Date,
  ): Promise<ConsentRecordEntity | null>;
  findExpiringSoon(now: Date, until: Date): Promise<ConsentRecordEntity[]>;
}
