import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { ReportMapper } from '../../application/mappers/report.mapper.js';
import type { ReportEntity } from '../../domain/entities/report.entity.js';
import type { IReportRepository } from '../../domain/interfaces/report-repository.interface.js';
import { Report, type ReportDocument } from '../schemas/report.schema.js';

@Injectable()
export class ReportRepository
  extends BaseRepository<ReportEntity, ReportDocument>
  implements IReportRepository
{
  constructor(
    @InjectModel(Report.name) model: Model<ReportDocument>,
    mapper: ReportMapper,
  ) {
    super(model, mapper);
  }

  async listByCase(caseId: string): Promise<ReportEntity[]> {
    return this.find({ caseId }, { sort: { createdAt: -1 }, limit: 20 });
  }
}
