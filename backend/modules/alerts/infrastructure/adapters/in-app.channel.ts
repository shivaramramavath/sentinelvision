import { Inject, Injectable, Optional } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { REDIS_CLIENT } from '../../../../libs/infrastructure/redis/redis.constants.js';
import {
  type IRealtimePublisher,
  REALTIME_PUBLISHER,
} from '../../../../libs/infrastructure/websocket/index.js';
import { NotificationMapper } from '../../application/mappers/notification.mapper.js';
import type { AlertDto } from '../../application/mappers/notification.mapper.js';
import type {
  AlertCandidateContext,
  INotificationChannel,
  UserContext,
} from '../../domain/interfaces/alert-channels.interface.js';
import type { INotificationRepository } from '../../domain/interfaces/notification-repository.interface.js';
import { NOTIFICATION_REPOSITORY } from '../../alerts.tokens.js';
import { ALERTS_CACHE_KEYS } from '../cache/alerts-cache.keys.js';
import { AlertsListCacheService } from '../cache/alerts-list-cache.service.js';

@Injectable()
export class InAppChannel implements INotificationChannel {
  constructor(
    @Inject(NOTIFICATION_REPOSITORY)
    private readonly repo: INotificationRepository,
    private readonly mapper: NotificationMapper,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    private readonly listCache: AlertsListCacheService,
    @Optional()
    @Inject(REALTIME_PUBLISHER)
    private readonly realtime?: IRealtimePublisher,
  ) {}

  async send(
    user: UserContext,
    alert: AlertDto,
    ctx?: AlertCandidateContext,
  ): Promise<void> {
    const saved = await this.repo.create({
      userId: user.id,
      type: alert.type,
      severity: alert.severity,
      actionRequired: alert.actionRequired,
      title: alert.title,
      body: alert.body,
      caseId: alert.caseId,
      candidateId: alert.candidateId,
      sightingId: alert.sightingId,
      band: alert.band,
      reasons: alert.reasons,
      readAt: null,
    });

    await Promise.all([
      this.redis.del(ALERTS_CACHE_KEYS.unreadKey(user.id)).catch(() => 0),
      this.listCache.invalidateAll(),
    ]);

    if (this.realtime) {
      const dto = this.mapper.toDto(saved);
      await this.realtime.publishToUser(user.id, 'alert.new', dto);
      if (ctx) {
        await this.realtime.publishToRoom(
          `case:${ctx.caseId}`,
          'candidate.created',
          {
            candidateId: ctx.candidateId,
            caseId: ctx.caseId,
            cameraId: ctx.cameraId,
            band: ctx.band,
            ts: ctx.ts,
          },
        );
        await this.realtime.publishToRoom(
          `camera:${ctx.cameraId}`,
          'camera.sighting',
          {
            cameraId: ctx.cameraId,
            caseId: ctx.caseId,
            sightingId: ctx.sightingId,
            ts: ctx.ts,
          },
        );
      }
    }
  }
}
