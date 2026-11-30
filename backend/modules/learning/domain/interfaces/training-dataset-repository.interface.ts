import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { TrainingDatasetEntity } from '../entities/training-dataset.entity.js';

export interface ITrainingDatasetRepository extends IRepository<TrainingDatasetEntity> {
  listRecent(limit?: number): Promise<TrainingDatasetEntity[]>;
  deleteExpiredOrCase(now: Date, withdrawnCaseIds: string[]): Promise<number>;
}
