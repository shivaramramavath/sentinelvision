import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { DataRequestEntity } from '../entities/data-request.entity.js';

export interface IDataRequestRepository extends IRepository<DataRequestEntity> {
  listRecent(limit?: number): Promise<DataRequestEntity[]>;
}
