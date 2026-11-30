import {
  Inject,
  Injectable,
  Optional,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConnectionOptions, Job } from 'bullmq';
import { createHash } from 'node:crypto';
import { APP_CONFIG } from '../../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../../libs/configuration/env.schema.js';
import { BaseProcessor } from '../../../../../libs/infrastructure/messaging/processors/base.processor.js';
import { QUEUE_NAMES } from '../../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { createRedisOptions } from '../../../../../libs/infrastructure/redis/redis.config.js';
import {
  MEDIA_STORAGE,
  type IMediaStorage,
} from '../../../../../libs/infrastructure/storage/media-storage.interface.js';
import type {
  IReportBuilder,
  IReportRepository,
} from '../../../domain/interfaces/report-repository.interface.js';
import { REPORT_BUILDER, REPORT_REPOSITORY } from '../../../reports.tokens.js';

export interface ReportPdfJob {
  reportId: string;
  caseId: string;
}

@Injectable()
export class ReportProcessor
  extends BaseProcessor<ReportPdfJob>
  implements OnModuleInit
{
  constructor(
    @Inject(REPORT_REPOSITORY) private readonly repo: IReportRepository,
    @Inject(REPORT_BUILDER) private readonly builder: IReportBuilder,
    @Inject(MEDIA_STORAGE) private readonly storage: IMediaStorage,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    if (!this.config || this.config.NODE_ENV === 'test') return;
    const connection = createRedisOptions(
      this.config,
    ) as unknown as ConnectionOptions;
    this.startWorker(QUEUE_NAMES.report, connection, { concurrency: 2 });
  }

  protected async handle(job: Job<ReportPdfJob>): Promise<void> {
    await this.processReport(job.data);
  }

  async processReport(data: ReportPdfJob): Promise<{
    publicId: string;
    sha256: string;
  }> {
    const pdf = await this.builder.build(data.caseId);
    const sha256 = createHash('sha256').update(pdf).digest('hex');
    const uploaded = await this.storage.upload(pdf, {
      folder: `reports/${data.caseId}`,
      resourceType: 'raw',
    });

    await this.repo.update(data.reportId, {
      status: 'ready',
      publicId: uploaded.publicId,
      sha256,
    });

    return { publicId: uploaded.publicId, sha256 };
  }
}
