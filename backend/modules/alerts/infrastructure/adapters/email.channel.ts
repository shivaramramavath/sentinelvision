import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Queue } from 'bullmq';
import type { Redis } from 'ioredis';
import { APP_CONFIG } from '../../../../libs/configuration/configuration.module.js';
import type { AppConfig } from '../../../../libs/configuration/env.schema.js';
import {
  getQueueToken,
  QUEUE_NAMES,
} from '../../../../libs/infrastructure/messaging/queue/queue-names.js';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import type { EmailJob } from '../../../mail/infrastructure/messaging/contracts/email.job.js';
import type { AlertDto } from '../../application/mappers/notification.mapper.js';
import type {
  AlertCandidateContext,
  INotificationChannel,
  UserContext,
} from '../../domain/interfaces/alert-channels.interface.js';

const EMAIL_THROTTLE_SEC = 600;

@Injectable()
export class EmailChannel implements INotificationChannel {
  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Optional()
    @Inject(getQueueToken(QUEUE_NAMES.email))
    private readonly emailQueue?: Queue<EmailJob>,
    @Optional() @Inject(APP_CONFIG) private readonly config?: AppConfig,
  ) {}

  async send(
    user: UserContext,
    alert: AlertDto,
    ctx?: AlertCandidateContext,
  ): Promise<void> {
    if (!this.emailQueue || !user.email) return;

    const caseId = ctx?.caseId ?? alert.caseId ?? 'unknown';
    const throttleKey = `mailthrottle:${caseId}:${user.id}`;
    const claimed = await this.redis.set(
      throttleKey,
      '1',
      'EX',
      EMAIL_THROTTLE_SEC,
      'NX',
    );
    if (claimed !== 'OK') {
      return;
    }

    const webOrigin = (this.config?.CORS_ORIGINS ?? 'http://localhost:3000')
      .split(',')[0]
      .trim();
    const loginUrl = `${webOrigin.replace(/\/$/, '')}/login`;

    await this.emailQueue.add(
      'candidate-alert',
      {
        to: user.email,
        template: 'candidate-alert',
        url: loginUrl,
        alert: {
          caseNumber: ctx?.caseNumber ?? caseId,
          cameraName: ctx?.cameraName ?? 'Camera',
          time: ctx?.ts ?? alert.createdAt,
          band: ctx?.band ?? alert.band ?? 'medium',
          actionRequired: alert.actionRequired,
        },
      },
      { removeOnComplete: true },
    );
  }
}
