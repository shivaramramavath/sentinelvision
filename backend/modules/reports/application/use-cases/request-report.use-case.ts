import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { BaseUseCase } from '../../../../libs/core/application/services/base-use-case.js';
import type { IReportRepository } from '../../domain/interfaces/report-repository.interface.js';
import { REPORT_REPOSITORY } from '../../reports.tokens.js';
import { ReportMapper, type ReportDto } from '../mappers/report.mapper.js';

export interface RequestReportInput {
  caseId: string;
  actorId: string;
}

@Injectable()
export class RequestReportUseCase extends BaseUseCase<
  RequestReportInput,
  ReportDto
> {
  protected readonly useCaseName = 'RequestReportUseCase';

  constructor(
    @Inject(REPORT_REPOSITORY) private readonly repo: IReportRepository,
    private readonly mapper: ReportMapper,
    private readonly events: EventEmitter2,
  ) {
    super();
  }

  protected async run(input: RequestReportInput): Promise<ReportDto> {
    const created = await this.repo.create({
      caseId: input.caseId,
      status: 'queued',
      requestedBy: input.actorId,
    });
    const dto = this.mapper.toDto(created);
    this.events.emit('report.requested', {
      reportId: dto.id,
      caseId: dto.caseId,
      requestedBy: dto.requestedBy,
    });
    return dto;
  }
}
