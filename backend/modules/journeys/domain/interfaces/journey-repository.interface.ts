import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { JourneyEntity } from '../entities/journey.entity.js';
import type { JourneyPath, JourneyStep } from './journey-strategy.interface.js';

export interface IJourneyRepository extends IRepository<JourneyEntity> {
  findByCaseId(caseId: string): Promise<JourneyEntity | null>;
  upsertByCaseId(data: {
    caseId: string;
    best: JourneyPath;
    alternatives: JourneyPath[];
    tentative: JourneyStep[];
    computedAt: Date;
  }): Promise<JourneyEntity>;
}
