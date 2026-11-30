import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { ReportEntity } from '../entities/report.entity.js';

export interface IReportRepository extends IRepository<ReportEntity> {
  listByCase(caseId: string): Promise<ReportEntity[]>;
}

export interface IReportBuilder {
  build(caseId: string): Promise<Buffer>;
}
