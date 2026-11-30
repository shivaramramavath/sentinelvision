import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import {
  MEDIA_STORAGE,
  type IMediaStorage,
} from '../../../../libs/infrastructure/storage/media-storage.interface.js';
import type { IReportRepository } from '../../domain/interfaces/report-repository.interface.js';
import { REPORT_REPOSITORY } from '../../reports.tokens.js';
import { ReportMapper, type ReportDto } from '../mappers/report.mapper.js';

@Injectable()
export class GetReportUseCase extends BaseUseCase<string, ReportDto> {
  protected readonly useCaseName = 'GetReportUseCase';

  constructor(
    @Inject(REPORT_REPOSITORY) private readonly repo: IReportRepository,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    private readonly mapper: ReportMapper,
  ) {
    super();
  }

  protected async run(reportId: string): Promise<ReportDto> {
    const entity = await this.repo.findById(reportId);
    if (!entity) {
      throw new NotFoundException(`Report ${reportId} not found`);
    }
    const signedUrl =
      entity.status === 'ready' && entity.publicId
        ? this.storage.signedUrl(entity.publicId, 300)
        : undefined;
    return this.mapper.toDto(entity, signedUrl);
  }
}
