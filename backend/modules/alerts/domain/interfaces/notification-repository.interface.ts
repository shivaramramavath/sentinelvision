import type { IRepository } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import type { NotificationEntity } from '../entities/notification.entity.js';

export interface ListAlertsFilter {
  userId: string;
  unreadOnly?: boolean;
  cursor?: string;
  limit?: number;
}

export interface INotificationRepository extends IRepository<NotificationEntity> {
  listForUser(filter: ListAlertsFilter): Promise<NotificationEntity[]>;
  countUnread(userId: string): Promise<number>;
  markRead(
    id: string,
    userId: string,
    at: Date,
  ): Promise<NotificationEntity | null>;
  markAllRead(userId: string, at: Date): Promise<number>;
}
