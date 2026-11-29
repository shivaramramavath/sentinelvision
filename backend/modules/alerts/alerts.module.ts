import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UsersModule } from '../users/users.module.js';
import {
  NOTIFICATION_CHANNELS,
  NOTIFICATION_REPOSITORY,
  RECIPIENT_POLICY,
} from './alerts.tokens.js';
import { CandidateAlertListener } from './application/listeners/candidate-alert.listener.js';
import { NotificationMapper } from './application/mappers/notification.mapper.js';
import { DefaultRecipientPolicy } from './application/policies/recipient.policy.js';
import { FanoutAlertUseCase } from './application/use-cases/fanout-alert.use-case.js';
import { ListAlertsUseCase } from './application/use-cases/list-alerts.use-case.js';
import { MarkAlertReadUseCase } from './application/use-cases/mark-alert-read.use-case.js';
import { MarkAllAlertsReadUseCase } from './application/use-cases/mark-all-alerts-read.use-case.js';
import { EmailChannel } from './infrastructure/adapters/email.channel.js';
import { InAppChannel } from './infrastructure/adapters/in-app.channel.js';
import { AlertsCacheModule } from './infrastructure/cache/alerts-cache.module.js';
import { NotificationRepository } from './infrastructure/repositories/notification.repository.js';
import {
  Notification,
  NotificationSchema,
} from './infrastructure/schemas/notification.schema.js';
import { AlertsController } from './presentation/controllers/alerts.controller.js';

@Module({
  imports: [
    AlertsCacheModule,
    UsersModule,
    MongooseModule.forFeature([
      { name: Notification.name, schema: NotificationSchema },
    ]),
  ],
  controllers: [AlertsController],
  providers: [
    NotificationMapper,
    { provide: NOTIFICATION_REPOSITORY, useClass: NotificationRepository },
    { provide: RECIPIENT_POLICY, useClass: DefaultRecipientPolicy },
    InAppChannel,
    EmailChannel,
    {
      provide: NOTIFICATION_CHANNELS,
      useFactory: (inApp: InAppChannel, email: EmailChannel) => [inApp, email],
      inject: [InAppChannel, EmailChannel],
    },
    CandidateAlertListener,
    FanoutAlertUseCase,
    ListAlertsUseCase,
    MarkAlertReadUseCase,
    MarkAllAlertsReadUseCase,
  ],
  exports: [
    NOTIFICATION_REPOSITORY,
    RECIPIENT_POLICY,
    NOTIFICATION_CHANNELS,
    FanoutAlertUseCase,
  ],
})
export class AlertsModule {}
