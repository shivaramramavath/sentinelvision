import { Module } from '@nestjs/common';
import { OVERVIEW_PROVIDER } from './analytics.tokens.js';
import { AnalyticsCacheListener } from './application/listeners/analytics-cache.listener.js';
import { OverviewService } from './application/services/overview.service.js';
import { GetActionQueueUseCase } from './application/use-cases/get-action-queue.use-case.js';
import { GetOverviewUseCase } from './application/use-cases/get-overview.use-case.js';
import { GetPriorityCasesUseCase } from './application/use-cases/get-priority-cases.use-case.js';
import { AnalyticsCacheModule } from './infrastructure/cache/analytics-cache.module.js';
import { AnalyticsController } from './presentation/controllers/analytics.controller.js';

@Module({
  imports: [AnalyticsCacheModule],
  controllers: [AnalyticsController],
  providers: [
    OverviewService,
    { provide: OVERVIEW_PROVIDER, useExisting: OverviewService },
    AnalyticsCacheListener,
    GetOverviewUseCase,
    GetPriorityCasesUseCase,
    GetActionQueueUseCase,
  ],
  exports: [OVERVIEW_PROVIDER, GetOverviewUseCase],
})
export class AnalyticsModule {}
