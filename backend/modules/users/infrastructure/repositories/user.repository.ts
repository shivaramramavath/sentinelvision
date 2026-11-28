import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { UserMapper } from '../../application/mappers/user.mapper.js';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { Role, UserStatus } from '../../domain/enums/user.enums.js';
import type {
  IUserRepository,
  ListUsersQuery,
  ListUsersResult,
} from '../../domain/interfaces/user-repository.interface.js';
import { User, type UserDocument } from '../schemas/user.schema.js';

@Injectable()
export class UserRepository
  extends BaseRepository<UserEntity, UserDocument>
  implements IUserRepository
{
  constructor(
    @InjectModel(User.name) model: Model<UserDocument>,
    mapper: UserMapper,
  ) {
    super(model, mapper);
  }

  async findByEmail(
    email: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null> {
    const normalized = email.trim().toLowerCase();
    const doc = await this.model
      .findOne({ email: normalized, ...this.defaultFilter() })
      .session(this.getSession(ctx) ?? null)
      .lean<UserDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async markVerified(
    id: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, ...this.defaultFilter() },
        { $set: { emailVerified: true, status: UserStatus.Active } },
        { returnDocument: 'after' },
      )
      .session(this.getSession(ctx) ?? null)
      .lean<UserDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async updatePasswordHash(
    id: string,
    passwordHash: string,
    ctx?: TxSessionContext,
  ): Promise<UserEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, ...this.defaultFilter() },
        { $set: { passwordHash } },
        { returnDocument: 'after' },
      )
      .session(this.getSession(ctx) ?? null)
      .lean<UserDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async listUsers(query: ListUsersQuery): Promise<ListUsersResult> {
    const filter: Record<string, unknown> = { ...this.defaultFilter() };
    if (query.role) filter.role = query.role;
    if (query.status) filter.status = query.status;
    if (query.search?.trim()) {
      const escaped = query.search
        .trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { email: { $regex: escaped, $options: 'i' } },
        { name: { $regex: escaped, $options: 'i' } },
      ];
    }

    const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
    const offset = Math.max(query.offset ?? 0, 0);

    const [docs, total] = await Promise.all([
      this.model
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .lean<UserDocument[]>()
        .exec(),
      this.model.countDocuments(filter).exec(),
    ]);

    return {
      items: docs.map((d) => this.mapper.toDomain(d)),
      total,
    };
  }

  async countActiveSuperAdmins(): Promise<number> {
    return this.model
      .countDocuments({
        ...this.defaultFilter(),
        role: Role.SuperAdmin,
        status: UserStatus.Active,
      })
      .exec();
  }

  async updateRole(id: string, role: Role): Promise<UserEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, ...this.defaultFilter() },
        { $set: { role } },
        { returnDocument: 'after' },
      )
      .lean<UserDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async updateStatus(
    id: string,
    status: UserStatus,
  ): Promise<UserEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, ...this.defaultFilter() },
        { $set: { status } },
        { returnDocument: 'after' },
      )
      .lean<UserDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }

  async softDeleteUser(id: string): Promise<boolean> {
    const res = await this.model
      .updateOne(
        { _id: id, ...this.defaultFilter() },
        { $set: { deletedAt: new Date(), status: UserStatus.Disabled } },
      )
      .exec();
    return res.modifiedCount > 0;
  }

  async linkProvider(
    id: string,
    provider: string,
    providerId: string,
  ): Promise<UserEntity | null> {
    const doc = await this.model
      .findOneAndUpdate(
        { _id: id, ...this.defaultFilter() },
        { $addToSet: { providers: { provider, providerId } } },
        { returnDocument: 'after' },
      )
      .lean<UserDocument>()
      .exec();
    return doc ? this.mapper.toDomain(doc) : null;
  }
}
