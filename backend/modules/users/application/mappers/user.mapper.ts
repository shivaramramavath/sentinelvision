import { Injectable } from '@nestjs/common';
import type { BaseMapper } from '../../../../libs/core/application/contracts/base.mapper.js';
import { UserEntity } from '../../domain/entities/user.entity.js';
import type { UserDocument } from '../../infrastructure/schemas/user.schema.js';
import type { UserDto } from '../dto/user.dto.js';

@Injectable()
export class UserMapper implements BaseMapper<
  UserEntity,
  UserDocument,
  UserDto
> {
  toDomain(doc: UserDocument): UserEntity {
    return new UserEntity({
      id: String(doc._id),
      email: doc.email,
      passwordHash: doc.passwordHash,
      name: doc.name,
      role: doc.role,
      status: doc.status,
      emailVerified: doc.emailVerified,
      providers: doc.providers ?? [],
      lastLoginAt: doc.lastLoginAt,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
      deletedAt: doc.deletedAt ?? null,
    });
  }

  toPersistence(entity: UserEntity): Partial<UserDocument> {
    return {
      email: entity.email.trim().toLowerCase(),
      passwordHash: entity.passwordHash,
      name: entity.name.trim(),
      role: entity.role,
      status: entity.status,
      emailVerified: entity.emailVerified,
      providers: entity.providers,
      lastLoginAt: entity.lastLoginAt,
    };
  }

  toDto(entity: UserEntity): UserDto {
    return {
      id: entity.id,
      email: entity.email,
      name: entity.name,
      role: entity.role,
      status: entity.status,
      emailVerified: entity.emailVerified,
    };
  }
}
