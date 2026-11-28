import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import type { TxSessionContext } from '../../../../libs/core/domain/interfaces/repository.interface.js';
import { BaseRepository } from '../../../../libs/infrastructure/database/base/base.repository.js';
import { UserMapper } from '../../application/mappers/user.mapper.js';
import type { UserEntity } from '../../domain/entities/user.entity.js';
import { UserStatus } from '../../domain/enums/user.enums.js';
import type { IUserRepository } from '../../domain/interfaces/user-repository.interface.js';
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
}
