import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { StorageModule } from '../../libs/infrastructure/storage/storage.module.js';
import { ReportMapper } from './application/mappers/report.mapper.js';
import { PdfReportBuilder } from './application/services/pdf-report.builder.js';
import { GetReportUseCase } from './application/use-cases/get-report.use-case.js';
import { RequestReportUseCase } from './application/use-cases/request-report.use-case.js';
import { ReportsCacheModule } from './infrastructure/cache/reports-cache.module.js';
import { ReportRepository } from './infrastructure/repositories/report.repository.js';
import {
  Report,
  ReportSchema,
} from './infrastructure/schemas/report.schema.js';
import { ReportsController } from './presentation/controllers/reports.controller.js';
import { REPORT_BUILDER, REPORT_REPOSITORY } from './reports.tokens.js';

@Module({
  imports: [
    StorageModule,
    ReportsCacheModule,
    MongooseModule.forFeature([{ name: Report.name, schema: ReportSchema }]),
  ],
  controllers: [ReportsController],
  providers: [
    ReportMapper,
    ReportRepository,
    { provide: REPORT_REPOSITORY, useExisting: ReportRepository },
    PdfReportBuilder,
    { provide: REPORT_BUILDER, useExisting: PdfReportBuilder },
    RequestReportUseCase,
    GetReportUseCase,
  ],
  exports: [
    ReportMapper,
    REPORT_REPOSITORY,
    REPORT_BUILDER,
    RequestReportUseCase,
    GetReportUseCase,
  ],
})
export class ReportsModule {}
