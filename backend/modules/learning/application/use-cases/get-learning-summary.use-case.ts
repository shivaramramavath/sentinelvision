import { Inject, Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { TrainingDatasetDto } from '../../domain/interfaces/learning-policies.interface.js';
import type { ITrainingDatasetRepository } from '../../domain/interfaces/training-dataset-repository.interface.js';
import { TRAINING_DATASET_REPOSITORY } from '../../learning.tokens.js';
import { TrainingDatasetMapper } from '../mappers/training-dataset.mapper.js';

export interface LearningSummaryDto {
  labelCountsBySource: Record<string, number>;
  allowedCases: Array<{
    id: string;
    caseNumber: string;
    personName: string;
    allowTraining: boolean;
    trainingConsentRef?: string;
  }>;
  datasets: TrainingDatasetDto[];
}

@Injectable()
export class GetLearningSummaryUseCase extends BaseUseCase<
  void,
  LearningSummaryDto
> {
  protected readonly useCaseName = 'GetLearningSummaryUseCase';

  constructor(
    @InjectConnection() private readonly connection: Connection,
    @Inject(TRAINING_DATASET_REPOSITORY)
    private readonly datasetRepo: ITrainingDatasetRepository,
    private readonly mapper: TrainingDatasetMapper,
  ) {
    super();
  }

  protected async run(): Promise<LearningSummaryDto> {
    const db = this.connection.db;
    const labelCountsBySource: Record<string, number> = {};
    const allowedCases: LearningSummaryDto['allowedCases'] = [];

    if (db) {
      const counts = await db
        .collection('calibration_labels')
        .aggregate<{
          _id: string;
          count: number;
        }>([
          { $match: { deletedAt: null } },
          { $group: { _id: '$source', count: { $sum: 1 } } },
        ])
        .toArray();
      for (const row of counts) {
        if (row._id) labelCountsBySource[row._id] = row.count;
      }

      const cases = await db
        .collection('cases')
        .find({ deletedAt: null })
        .project({
          _id: 1,
          caseNumber: 1,
          personName: 1,
          allowTraining: 1,
          trainingConsentRef: 1,
        })
        .sort({ updatedAt: -1 })
        .limit(50)
        .toArray();
      for (const c of cases) {
        allowedCases.push({
          id: String(c._id),
          caseNumber: String(c.caseNumber ?? ''),
          personName: String(c.personName ?? ''),
          allowTraining: Boolean(c.allowTraining),
          trainingConsentRef: c.trainingConsentRef
            ? String(c.trainingConsentRef)
            : undefined,
        });
      }
    }

    const datasets = (await this.datasetRepo.listRecent(20)).map((d) =>
      this.mapper.toDto(d),
    );

    return { labelCountsBySource, allowedCases, datasets };
  }
}
