import { Module } from '@nestjs/common';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ConfigurationModule } from '../../../libs/configuration/configuration.module.js';
import { CacheModule } from '../../../libs/infrastructure/cache/cache.module.js';
import { DatabaseModule } from '../../../libs/infrastructure/database/database.module.js';
import { MessagingModule } from '../../../libs/infrastructure/messaging/messaging.module.js';
import { MlClientModule } from '../../../libs/infrastructure/ml/ml.module.js';
import { OutboxRelayModule } from '../../../libs/infrastructure/messaging/outbox/outbox-relay.module.js';
import { RedisModule } from '../../../libs/infrastructure/redis/redis.module.js';
import { WebsocketModule } from '../../../libs/infrastructure/websocket/websocket.module.js';
import { LoggingModule } from '../../../libs/observability/logging/logging.module.js';
import { AlertsQueueModule } from '../../../modules/alerts/alerts-queue.module.js';
import { AuditQueueModule } from '../../../modules/audit/infrastructure/messaging/audit-queue.module.js';
import { CamerasQueueModule } from '../../../modules/cameras/cameras-queue.module.js';
import { CandidatesQueueModule } from '../../../modules/candidates/candidates-queue.module.js';
import { ComplianceQueueModule } from '../../../modules/compliance/compliance-queue.module.js';
import { ConsentQueueModule } from '../../../modules/consent/consent-queue.module.js';
import { EmailProcessor } from '../../../modules/mail/infrastructure/messaging/processors/email.processor.js';
import { EvidenceQueueModule } from '../../../modules/evidence/evidence-queue.module.js';
import { FeedbackQueueModule } from '../../../modules/feedback/feedback-queue.module.js';
import { JobsQueueModule } from '../../../modules/jobs/jobs-queue.module.js';
import { JourneysQueueModule } from '../../../modules/journeys/journeys-queue.module.js';
import { LearningQueueModule } from '../../../modules/learning/learning-queue.module.js';
import { ModelsQueueModule } from '../../../modules/models/models-queue.module.js';
import { MailModule } from '../../../modules/mail/mail.module.js';
import { ReferencesQueueModule } from '../../../modules/references/references-queue.module.js';
import { ReportsQueueModule } from '../../../modules/reports/reports-queue.module.js';
import { SightingsQueueModule } from '../../../modules/sightings/sightings-queue.module.js';
import { StreamQueueModule } from '../../../modules/stream/infrastructure/messaging/stream-queue.module.js';
import { WatchlistQueueModule } from '../../../modules/watchlist/watchlist-queue.module.js';

@Module({
  imports: [
    EventEmitterModule.forRoot(),
    ConfigurationModule,
    LoggingModule,
    DatabaseModule,
    RedisModule,
    WebsocketModule,
    CacheModule,
    MessagingModule,
    MlClientModule,
    OutboxRelayModule,
    MailModule,
    AlertsQueueModule,
    AuditQueueModule,
    StreamQueueModule,
    CamerasQueueModule,
    CandidatesQueueModule,
    ComplianceQueueModule,
    ConsentQueueModule,
    EvidenceQueueModule,
    FeedbackQueueModule,
    JobsQueueModule,
    JourneysQueueModule,
    LearningQueueModule,
    ModelsQueueModule,
    ReferencesQueueModule,
    ReportsQueueModule,
    SightingsQueueModule,
    WatchlistQueueModule,
  ],
  providers: [EmailProcessor],
})
export class WorkerModule {}
