import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { NotificationMapper } from '../../application/mappers/notification.mapper.js';
import type { NotificationEntity } from '../../domain/entities/notification.entity.js';
import type {
  INotificationRepository,
  ListAlertsFilter,
} from '../../domain/interfaces/notification-repository.interface.js';
import {
  Notification,
  type NotificationDocument,
} from '../schemas/notification.schema.js';

@Injectable()
export class NotificationRepository
  extends BaseRepository<NotificationEntity, NotificationDocument>
  implements INotificationRepository
{
  constructor(
    @InjectModel(Notification.name) model: Model<NotificationDocument>,
    mapper: NotificationMapper,
  ) {
    super(model, mapper);
  }

  async listForUser(filter: ListAlertsFilter): Promise<NotificationEntity[]> {
    const query: Record<string, unknown> = {
      userId: filter.userId,
      deletedAt: null,
    };
    if (filter.unreadOnly) {
      query.readAt = null;
    }
    if (filter.cursor) {
      query._id = { $lt: filter.cursor };
    }
    const limit = Math.min(100, Math.max(1, filter.limit ?? 20));
    const docs = await this.model
      .find(query)
      .sort({ createdAt: -1, _id: -1 })
      .limit(limit)
      .lean<NotificationDocument[]>()
      .exec();
    return docs.map((d) => this.mapper.toDomain(d));
  }

  async countUnread(userId: string): Promise<number> {
    return this.model
      .countDocuments({ userId, readAt: null, deletedAt: null })
      .exec();
  }

  async markRead(
    id: string,
    userId: string,
    at: Date,
  ): Promise<NotificationEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, userId, deletedAt: null },
        { $set: { readAt: at } },
        { new: true },
      )
      .lean<NotificationDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async markAllRead(userId: string, at: Date): Promise<number> {
    const res = await this.model
      .updateMany(
        { userId, readAt: null, deletedAt: null },
        { $set: { readAt: at } },
      )
      .exec();
    return res.modifiedCount ?? 0;
  }
}
