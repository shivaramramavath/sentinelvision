import {
  type MiddlewareConsumer,
  Module,
  type NestModule,
} from '@nestjs/common';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ETagInterceptor } from '../../../libs/common/http/etag.interceptor.js';
import { AlertsModule } from '../../../modules/alerts/alerts.module.js';
import { AnalyticsModule } from '../../../modules/analytics/analytics.module.js';
import { AuditModule } from '../../../modules/audit/audit.module.js';
import { AuthModule } from '../../../modules/auth/auth.module.js';
import { CamerasModule } from '../../../modules/cameras/cameras.module.js';
import { CandidatesModule } from '../../../modules/candidates/candidates.module.js';
import { CasesModule } from '../../../modules/cases/cases.module.js';
import { ComplianceModule } from '../../../modules/compliance/compliance.module.js';
import { ConsentModule } from '../../../modules/consent/consent.module.js';
import { ContextModule } from '../../../modules/context/context.module.js';
import { DevicesModule } from '../../../modules/devices/devices.module.js';
import { EvidenceModule } from '../../../modules/evidence/evidence.module.js';
import { FeedbackModule } from '../../../modules/feedback/feedback.module.js';
import { JobsModule } from '../../../modules/jobs/jobs.module.js';
import { JourneysModule } from '../../../modules/journeys/journeys.module.js';
import { LearningModule } from '../../../modules/learning/learning.module.js';
import { JwtAuthGuard } from '../../../modules/auth/presentation/guards/jwt-auth.guard.js';
import { StepUpGuard } from '../../../modules/auth/presentation/guards/step-up.guard.js';
import { MailModule } from '../../../modules/mail/mail.module.js';
import { ModelsModule } from '../../../modules/models/models.module.js';
import { DenyByDefaultGuard } from '../../../modules/rbac/presentation/guards/deny-by-default.guard.js';
import { PermissionsGuard } from '../../../modules/rbac/presentation/guards/permissions.guard.js';
import { RolesGuard } from '../../../modules/rbac/presentation/guards/roles.guard.js';
import { RbacModule } from '../../../modules/rbac/rbac.module.js';
import { RealtimeModule } from '../../../modules/realtime/realtime.module.js';
import { ReferencesModule } from '../../../modules/references/references.module.js';
import { ReportsModule } from '../../../modules/reports/reports.module.js';
import { ReviewsModule } from '../../../modules/reviews/reviews.module.js';
import { SearchModule } from '../../../modules/search/search.module.js';
import { SettingsModule } from '../../../modules/settings/settings.module.js';
import { SightingsModule } from '../../../modules/sightings/sightings.module.js';
import { StreamModule } from '../../../modules/stream/stream.module.js';
import { ThresholdsModule } from '../../../modules/thresholds/thresholds.module.js';
import { TimeModule } from '../../../modules/time/time.module.js';
import { TopologyModule } from '../../../modules/topology/topology.module.js';
import { UsersModule } from '../../../modules/users/users.module.js';
import { VerificationModule } from '../../../modules/verification/verification.module.js';
import { WatchlistModule } from '../../../modules/watchlist/watchlist.module.js';
import { RequestIdMiddleware } from '../../../libs/common/middleware/request-id.middleware.js';
import { TimeService } from '../../../libs/common/time/time.service.js';
import { ConfigurationModule } from '../../../libs/configuration/configuration.module.js';
import { DatabaseModule } from '../../../libs/infrastructure/database/database.module.js';
import { CacheModule } from '../../../libs/infrastructure/cache/cache.module.js';
import { MlClientModule } from '../../../libs/infrastructure/ml/ml.module.js';
import { RedisModule } from '../../../libs/infrastructure/redis/redis.module.js';
import { WebsocketModule } from '../../../libs/infrastructure/websocket/websocket.module.js';
import { VectorModule } from '../../../libs/infrastructure/external/vector/vector.module.js';
import { StorageModule } from '../../../libs/infrastructure/storage/storage.module.js';
import { ConnectionsStatusService } from '../../../libs/observability/health/connections-status.service.js';
import { ObservabilityHealthModule } from '../../../libs/observability/health/health.module.js';
import { LoggingModule } from '../../../libs/observability/logging/logging.module.js';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    ConfigurationModule,
    LoggingModule,
    DatabaseModule,
    RedisModule,
    WebsocketModule,
    CacheModule,
    MlClientModule,
    VectorModule,
    StorageModule,
    ObservabilityHealthModule,
    UsersModule,
    MailModule,
    AlertsModule,
    AnalyticsModule,
    AuthModule,
    RbacModule,
    AuditModule,
    CamerasModule,
    CandidatesModule,
    CasesModule,
    ComplianceModule,
    ConsentModule,
    ContextModule,
    DevicesModule,
    EvidenceModule,
    FeedbackModule,
    JobsModule,
    JourneysModule,
    LearningModule,
    ModelsModule,
    RealtimeModule,
    ReferencesModule,
    ReportsModule,
    ReviewsModule,
    SearchModule,
    SettingsModule,
    SightingsModule,
    StreamModule,
    ThresholdsModule,
    TimeModule,
    TopologyModule,
    VerificationModule,
    WatchlistModule,
  ],
  providers: [
    TimeService,
    ConnectionsStatusService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: DenyByDefaultGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_GUARD, useClass: StepUpGuard },
    { provide: APP_INTERCEPTOR, useClass: ETagInterceptor },
  ],
  exports: [TimeService, ConnectionsStatusService],
})
export class ApiModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
